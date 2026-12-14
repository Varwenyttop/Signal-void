# Озвучка записей. rhvoice — запасная, piper — голоса с Hugging Face (rhasspy/piper-voices)
import json, re, subprocess, sys, tempfile, urllib.request, os
game, places = open('www/game.js').read(), open('www/places.js').read()
texts = lambda s, a: re.findall(r"'((?:[^'\\]|\\.)*)'", s.split(a, 1)[1].split('];', 1)[0])
clips = [('lore%d' % i, t, 'lore') for i, t in enumerate(texts(game, 'const LORE = ['))]
clips += [('note%d' % i, t.strip('«»'), 'note') for i, t in enumerate(texts(places, 'const notes = ['))]
clips += [('mon%d' % i, t, 'mon') for i, t in enumerate(['Открой дверь. Это я.', 'Помоги мне. Мне холодно.', 'Я тебя вижу.', 'Оператор, ответьте.'])]
plus = open('www/plus.js').read()
clips += [('intro%d' % i, t, 'lore') for i, t in enumerate(texts(plus, 'const INTRO = ['))]
clips += [('story%d' % i, t, 'note') for i, t in enumerate(texts(plus, 'const STORY = ['))]
clips += [('scream0', 'Я нашло тебя! Теперь твой голос мой!', 'mon')]
fx = {'lore': 'highpass=f=300,lowpass=f=3200,aecho=0.8:0.6:40:0.25,volume=1.6',
      'note': 'highpass=f=120,lowpass=f=6000',
      'mon': 'asetrate=22050*0.74,aresample=22050,atempo=1.08,aecho=0.8:0.8:90|170:0.5|0.3'}
piper = sys.argv[1:] == ['piper']
tmp = tempfile.mkdtemp()
def model(name):
    path = f'{tmp}/{name}.onnx'
    for ext in ('', '.json'):
        if not os.path.exists(path + ext):
            urllib.request.urlretrieve(f'https://huggingface.co/rhasspy/piper-voices/resolve/main/ru/ru_RU/{name}/medium/ru_RU-{name}-medium.onnx{ext}', path + ext)
    return path
for n, t, kind in clips:
    wav = f'{tmp}/{n}.wav'
    if piper:
        cmd = [sys.executable, '-m', 'piper', '-m', model({'lore': 'dmitri', 'note': 'irina', 'mon': 'denis'}[kind]), '-f', wav]
    else:
        cmd = ['RHVoice-test', '-p', {'lore': 'aleksandr', 'note': 'anna', 'mon': 'aleksandr'}[kind], '-o', wav]
    subprocess.run(cmd, input=t, text=True, check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ar', '22050', '-af', 'aresample=22050,' + fx[kind], '-ac', '1', '-b:a', '48k', f'www/voice/{n}.mp3'], check=True)
print(len(clips), 'клипов')
