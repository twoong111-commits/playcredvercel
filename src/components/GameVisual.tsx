import { useState } from 'react';
import { GameItem } from '../types/store';

interface GameVisualProps {
  game: GameItem;
  className?: string;
}

export function GameVisual({ game, className = '' }: GameVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError || !game.imagePath) {
    return (
      <div
        className={`relative w-full h-full overflow-hidden bg-gradient-to-br from-[#141A26] via-[#172133] to-[#0D1118] flex items-center justify-center p-6 ${className}`}
      >
        <div className="relative text-center">
          <p className="font-display text-lg font-bold tracking-tight text-white">
            {game.name}
          </p>
          <p className="text-xs text-slate-400 mt-1">{game.currencyName}</p>
        </div>
      </div>
    );
  }

  if (game.imageFit === 'contain') {
    return (
      <div
        className={`relative w-full h-full overflow-hidden bg-gradient-to-br from-[#161D2D] via-[#121722] to-[#0C0F16] flex items-center justify-center p-4 ${className}`}
      >
        <img
          src={game.imagePath}
          alt={`${game.name} — ${game.currencyName}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="max-h-full max-w-full w-auto h-full object-contain rounded-2xl shadow-lg"
        />
      </div>
    );
  }

  if (game.imageFit === 'banner') {
    return (
      <div
        className={`relative w-full h-full overflow-hidden bg-[#0D1118] flex items-center justify-center ${className}`}
      >
        <img
          src={game.imagePath}
          alt={`${game.name} — ${game.currencyName}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <img
      src={game.imagePath}
      alt={`${game.name} — ${game.currencyName}`}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
