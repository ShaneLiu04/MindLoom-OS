"""A11 third increment: streaming SenseVoice partial, optional local TTS and authorized region OCR."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import subprocess
import sys
from PIL import Image, ImageOps
from recording import Recording

root=Path(__file__).resolve().parents[2]
CHECK='--check' in sys.argv
DEST=root/'docs/demos/26-perception.gif'
with TemporaryDirectory(prefix='autos-perception-gif-') as tmp:
    directory=Path(tmp)
    env={**os.environ,'AUTOS_PERCEPTION_SHOTS':tmp}
    subprocess.run(['node','agentic-os/node_modules/electron/cli.js','scripts/check-perception-electron.mjs'],
                   cwd=root,env=env,check=True,timeout=120)
    if not CHECK:
        movie=Recording(directory,'26')
        def add(name,caption,ms):
            with Image.open(directory/(name+'.png')) as source:
                if name=='region':
                    shot=source.convert('RGB')
                    cropped=shot.crop((0,0,shot.width,max(1,shot.height-52)))
                    screen=ImageOps.contain(cropped,(1230,640),Image.Resampling.LANCZOS)
                    box=((1280-screen.width)//2,(666-screen.height)//2)
                else:
                    screen=source.convert('RGB').resize((1020,622),Image.Resampling.LANCZOS)
                    box=(130,22)
            movie.add_frame(screen,caption,ms,box=box)
        add('early','Streaming SenseVoice partial arrives while still speaking; local TTS is opt-in.',3400)
        add('speaking','Final commits and local speech reads the summary; microphone pauses to prevent echo.',3200)
        add('region','An explicit one-shot region selection freezes the screen; no background recording.',3800)
        add('ocr','Local OCR turns the region into read-only evidence with handoff actions.',4200)
        movie.save(DEST)
