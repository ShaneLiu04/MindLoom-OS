import {existsSync} from 'node:fs';
import {getLlama, LlamaGrammar, LlamaGrammarEvaluationState} from 'node-llama-cpp';
import {grammar, REWRITE, SYSTEM} from './intent-ops.js';

// One resident model and one sequence. Its instructions stay evaluated, so a sentence costs only its own few
// tokens. Rewriting borrows the sequence and the evaluated instructions are read back from disk afterwards:
// a second context would take the memory that speech needs.
process.once('disconnect', () => process.exit(0));
const [, , modelPath, threads, saved] = process.argv;
let ready, known, rules;
const load = async () => {
  const llama = await getLlama({gpu: false, build: 'never'});
  const model = await llama.loadModel({modelPath, useMmap: true});
  const context = await model.createContext({contextSize: 2560, flashAttention: true, experimentalKvCacheKeyType: 'Q8_0', experimentalKvCacheValueType: 'Q8_0', threads: Number(threads), batchSize: 256});
  const plan = context.getSequence();
  return {llama, model, plan};
};
// Both supported families speak ChatML. An empty thought block asks for the answer directly.
function tokens(model, system, user) {
  const bos = model.fileInfo.metadata.tokenizer?.chat_template?.includes('bos_token') && model.tokens.bos;
  const head = `<|im_start|>system\n${system}<|im_end|>\n`;
  return [...bos !== undefined && bos !== false && bos !== null ? [bos] : [], ...model.tokenize(head, true),
    ...user === null ? [] : [...model.tokenize('<|im_start|>user\n', true), ...model.tokenize(user, false), ...model.tokenize('<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n', true)]];
}
// An evaluated prompt is kept on disk, so neither a restart nor a switch between the two reads it again.
async function stand(sequence, model, system, file) {
  if (file && existsSync(file)) await sequence.loadStateFromFile(file, {acceptRisk: true}).catch(() => {});
  const head = tokens(model, system, null);
  await sequence.adaptStateToTokens(head, false);
  const fresh = head.slice(sequence.nextTokenIndex);
  if (fresh.length) await sequence.evaluateWithoutGeneratingNewTokens(fresh);
  if (fresh.length && file) await sequence.saveStateToFile(file).catch(() => {});
  return fresh.length;
}
async function run(sequence, input, {most, state}) {
  await sequence.adaptStateToTokens(input.slice(0, -1), false);
  const fresh = input.slice(sequence.nextTokenIndex), out = [];
  for await (const token of sequence.evaluate(fresh, {temperature: 0, ...state ? {grammarEvaluationState: state} : {}})) {
    if (sequence.model.isEogToken(token)) break;
    out.push(token);
    if (out.length >= most) break;
  }
  return {text: sequence.model.detokenize(out).trim(), read: fresh.length, wrote: out.length};
}

// Strictly one at a time: the next sentence waits until the instructions are back.
let turn = Promise.resolve();
process.on('message', message => { turn = turn.then(() => handle(message)); });
async function handle({id, op, user, names = [], most = 1}) {
  try {
    const {llama, model, plan} = await (ready ??= load());
    if (op === 'write') {
      await stand(plan, model, REWRITE, saved && saved + '2');
      process.send({id, ...await run(plan, tokens(model, REWRITE, user), {most: 100})});
      await stand(plan, model, SYSTEM, saved);
      return;
    }
    // Read along while the person is still speaking. Whatever is already evaluated need not be read afterwards.
    if (op === 'read') {
      const open = [...tokens(model, SYSTEM, null), ...model.tokenize('<|im_start|>user\n', true), ...model.tokenize(user, false)].slice(0, -1);
      await plan.adaptStateToTokens(open, false);
      const fresh = open.slice(plan.nextTokenIndex);
      if (fresh.length) await plan.evaluateWithoutGeneratingNewTokens(fresh);
      return process.send({id, text: '', read: fresh.length, wrote: 0});
    }
    if (op === 'usage') return process.send({id, text: String(process.memoryUsage().rss)});
    if (op === 'warm') {
      const read = await stand(plan, model, SYSTEM, saved);
      // Restoring the instructions touches none of the weights. Without one real step, the first sentence
      // a person says would pay for reading the whole model from disk.
      await run(plan, tokens(model, SYSTEM, '用户: 你好'), {most: 1});
      return process.send({id, text: '', read, wrote: 0});
    }
    const key = `${most}\n${names.join('\n')}`;
    if (known !== key) { rules = new LlamaGrammar(llama, {grammar: grammar(names, most)}); known = key; }
    process.send({id, ...await run(plan, tokens(model, SYSTEM, user), {most: 80, state: new LlamaGrammarEvaluationState({model, grammar: rules})})});
  } catch (error) {
    console.error('灵犀 OS mind:', error.name, error.message);
    process.send({id, error: true});
  }
}
