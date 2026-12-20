import React, { useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, SkipForward, Sparkles } from 'lucide-react';
import libraryArt from '../assets/intro/intro_library.jpg';
import spellArt from '../assets/intro/intro_spell.jpg';
import arrivalArt from '../assets/intro/intro_arrival.jpg';

const CHAPTERS = [
  {
    eyebrow: 'Пролог · Глава первая',
    title: 'Книга, которой не должно было быть',
    text: 'Макс с детства увлекался книгами о магии. Он читал легенды, изучал древние символы и мечтал однажды найти настоящее заклинание. В тот вечер в старой библиотеке его взгляд зацепился за книгу без названия.',
    image: libraryArt,
    imageAlt: 'Герой находит загадочную книгу в старой библиотеке',
    imageLabel: 'Старая библиотека · поздний вечер',
  },
  {
    eyebrow: 'Пролог · Глава вторая',
    title: 'Слова на забытом языке',
    text: 'Дома Макс раскрыл находку и увидел на пожелтевшей странице заклинание. Он прочитал его вслух — и древние слова отозвались светом, которого не должно было существовать.',
    image: spellArt,
    imageAlt: 'Древняя книга открывает портал в комнате героя',
    imageLabel: 'Последняя страница · первое заклинание',
  },
  {
    eyebrow: 'Пролог · Глава третья',
    title: 'Мир за страницей',
    text: 'Комната Макса вспыхнула рунами, страницы закружились вихрем — и пол исчез у него под ногами. Очнувшись, он увидел чужую луну над незнакомым миром. Теперь тебе предстоит пройти его путь и найти дорогу домой.',
    image: arrivalArt,
    imageAlt: 'Герой впервые видит незнакомый мир за порталом',
    imageLabel: 'По ту сторону портала · неизвестный мир',
  },
];

interface IntroScreenProps { onFinish: () => void }

export const IntroScreen: React.FC<IntroScreenProps> = ({ onFinish }) => {
  const [chapter, setChapter] = useState(0);
  const current = CHAPTERS[chapter];
  const finish = () => {
    try { localStorage.setItem('book_of_return_intro_seen_v1', '1'); } catch { /* storage may be disabled */ }
    onFinish();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#08060b] text-[#f4ead8]">
      {/* Full-bleed illustrated story panels */}
      <div key={current.image} className="absolute inset-0 animate-[intro-image-in_1.1s_ease-out_both]">
        <img src={current.image} alt={current.imageAlt} className="h-full w-full object-cover" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/95" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/35 via-transparent to-black/10" />
      <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-[#e6bb68]/20" />

      <header className="absolute inset-x-0 top-0 flex items-center justify-between p-5 sm:p-8">
        <div className="flex items-center gap-3 text-[#f2d28f] drop-shadow-lg">
          <BookOpen className="h-5 w-5 sm:h-6 sm:w-6" />
          <span className="text-[10px] font-bold uppercase tracking-[.25em] sm:text-xs">Книга Возвращения</span>
        </div>
        <button onClick={finish} className="flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-3 py-2 text-[10px] uppercase tracking-wider text-white/80 backdrop-blur transition hover:border-white/60 hover:text-white sm:px-4 sm:text-xs">
          <SkipForward className="h-4 w-4" />Пропустить
        </button>
      </header>

      <main key={`story-${chapter}`} className="absolute inset-x-0 bottom-0 mx-auto flex w-full max-w-6xl animate-[intro-copy-in_.7s_ease-out_both] flex-col gap-4 px-5 pb-7 sm:px-10 sm:pb-10 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="max-w-3xl">
          <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.28em] text-[#f2d28f] sm:text-xs">
            <Sparkles className="h-4 w-4" />{current.eyebrow}
          </div>
          <h1 className="font-display max-w-3xl text-3xl font-bold leading-[1.06] text-[#fff4dc] drop-shadow-[0_3px_16px_rgba(0,0,0,.85)] sm:text-5xl lg:text-6xl">{current.title}</h1>
          <p className="font-lore mt-4 max-w-2xl text-base leading-7 text-[#f0e5d3] drop-shadow-[0_2px_8px_rgba(0,0,0,.95)] sm:text-xl sm:leading-8">{current.text}</p>
          <div className="mt-4 text-[9px] uppercase tracking-[.2em] text-white/55 sm:text-[10px]">{current.imageLabel}</div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-5 lg:flex-col lg:items-end lg:gap-6">
          <div className="flex items-center gap-2" aria-label={`Глава ${chapter + 1} из ${CHAPTERS.length}`}>
            <span className="mr-2 font-display text-sm tabular-nums text-white/75">0{chapter + 1}<span className="text-white/35"> / 0{CHAPTERS.length}</span></span>
            {CHAPTERS.map((_, i) => <button key={i} aria-label={`Перейти к главе ${i + 1}`} onClick={() => setChapter(i)} className={`h-1.5 rounded-full transition-all ${i === chapter ? 'w-11 bg-[#f2d28f]' : 'w-5 bg-white/45 hover:bg-white/75'}`} />)}
          </div>
          <div className="flex items-center gap-2">
            {chapter > 0 && <button onClick={() => setChapter(chapter - 1)} className="rounded-full border border-white/30 bg-black/40 p-3 text-white backdrop-blur transition hover:bg-black/70" aria-label="Предыдущая глава"><ChevronLeft className="h-5 w-5" /></button>}
            <button onClick={chapter + 1 < CHAPTERS.length ? () => setChapter(chapter + 1) : finish} className="bronze-btn bronze-btn-primary flex items-center gap-2 rounded-md px-5 py-3 font-display text-sm font-bold uppercase tracking-wide shadow-[0_8px_32px_rgba(0,0,0,.35)] sm:px-7 sm:py-3.5">
              {chapter + 1 < CHAPTERS.length ? 'Далее' : 'Войти в этот мир'}<ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
