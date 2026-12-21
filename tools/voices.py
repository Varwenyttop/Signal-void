# Озвучка записей. rhvoice — запасная, piper — голоса с Hugging Face (rhasspy/piper-voices)
import json, re, subprocess, sys, tempfile, urllib.request, os
game, places = open('www/game.js').read(), open('www/places.js').read()
sfx, dish = open('www/sfx.js').read(), open('www/dishnet.js').read()
texts = lambda s, a: re.findall(r"'((?:[^'\\]|\\.)*)'", s.split(a, 1)[1].split('];', 1)[0])
clips = [('lore%d' % i, t, 'lore') for i, t in enumerate(texts(game, 'const LORE = ['))]
clips += [('note%d' % i, t.strip('«»'), 'note') for i, t in enumerate(texts(places, 'const notes = ['))]
clips += [('mon%d' % i, t, 'mon') for i, t in enumerate(['Открой дверь. Это я.', 'Помоги мне. Мне холодно.', 'Я тебя вижу.', 'Оператор, ответьте.', 'Не оборачивайся.', 'Ты слишком громко дышишь.', 'Я здесь уже давно.', 'Открой. Я только поговорю.', 'Выключи свет. Так лучше.', 'Почему ты не отвечаешь?', 'Я помню этот дом.', 'Сигнал зовёт тебя.', 'Выйди ко мне.', 'Здесь тепло. Иди сюда.', 'Ты уже слушаешь.', 'Не бойся. Скоро всё стихнет.', 'Я стою за дверью.', 'Тише. Они слушают.', 'Ты не один.', 'Посмотри на меня.', 'Я принёс тебе свет.', 'Зачем ты включил передатчик?', 'Они давно ждут.', 'Не уходи далеко.', 'Мне нужно твоё лицо.', 'Слышишь? Это мои шаги.', 'Оглянись.', 'Тут нет никого. Кроме меня.', 'Ты принёс сигнал домой.', 'Спи. Я посижу рядом.', 'Дверь тебя не спасёт.', 'Я уже внутри.'])]
fx = {'lore': 'highpass=f=300,lowpass=f=3200,aecho=0.8:0.6:40:0.25,volume=1.6',
      'note': 'highpass=f=120,lowpass=f=6000',
      'rad': 'highpass=f=380,lowpass=f=3000,aecho=0.6:0.5:30:0.3,volume=1.5',
      'mon': 'asetrate=22050*0.74,aresample=22050,atempo=1.08,aecho=0.8:0.8:90|170:0.5|0.3'}
clips += [('rad%d' % i, t, 'rad') for i, t in enumerate(texts(sfx, 'const RAD = ['))]
clips += [('dn%d' % i, t, 'rad') for i, t in enumerate(texts(dish, 'const VO = ['))]
clips += [('intro%d' % i, t, 'lore') for i, t in enumerate(texts(game, 'window.INTRO = ['))]
clips += [('st%d' % i, t, 'lore') for i, t in enumerate(texts(game, 'const STORY = ['))]
clips += [('dp%d' % i, t, 'lore') for i, t in enumerate(texts(game, 'const DIARY = ['))]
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
        cmd = [sys.executable, '-m', 'piper', '-m', model({'lore': 'dmitri', 'note': 'irina', 'mon': 'denis', 'rad': 'irina'}[kind]), '-f', wav]
    else:
        cmd = ['RHVoice-test', '-p', {'lore': 'aleksandr', 'note': 'anna', 'mon': 'aleksandr', 'rad': 'anna'}[kind], '-o', wav]
    subprocess.run(cmd, input=t, text=True, check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ar', '22050', '-af', 'aresample=22050,' + fx[kind], '-ac', '1', '-b:a', '48k', f'www/voice/{n}.mp3'], check=True)
print(len(clips), 'клипов')
