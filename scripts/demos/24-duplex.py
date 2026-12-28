"""A11 duplex voice: real Electron panel, local Whisper and a synthetic microphone."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import subprocess
import sys
from PIL import Image
from recording import Recording

root=Path(__file__).resolve().parents[2]
CHECK='--check' in sys.argv
DEST=root/'docs/demos/24-duplex.gif'
with TemporaryDirectory(prefix='autos-duplex-gif-') as tmp:
    directory=Path(tmp)
    env={**os.environ,'AUTOS_DUPLEX_SHOTS':tmp}
    subprocess.run(['node','agentic-os/node_modules/electron/cli.js','scripts/check-duplex-electron.mjs'],
                   cwd=root,env=env,check=True,timeout=110)
    if not CHECK:
        movie=Recording(directory,'24')
        def add(name,caption,ms):
            with Image.open(directory/(name+'.png')) as source:
                screen=source.convert('RGB').resize((1020,622),Image.Resampling.LANCZOS)
            movie.add_frame(screen,caption,ms,box=(130,22))
        add('listening','F9 opens an explicit duplex session. The microphone is visibly on.',2200)
        add('early','While I am still speaking, a read-only budget check is already prepared.',3600)
        add('final','The utterance ends: the same check is committed and recent context is kept.',2800)
        add('corrected','The next sentence corrects the number without touching the microphone.',3400)
        add('stopped','Lose focus and the session stops; the source stays read-only.',2600)
        movie.save(DEST)
