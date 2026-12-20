import { useState } from 'react';

interface UserAvatarProps {
  url?: string | null;
  emoji?: string;
  name?: string;
  className?: string;
  emojiClassName?: string;
}

export function UserAvatar({
  url,
  emoji = '🌟',
  name = 'User',
  className = 'h-9 w-9 rounded-xl',
  emojiClassName = 'text-lg',
}: UserAvatarProps) {
  const [broken, setBroken] = useState(false);

  if (url && !broken) {
    return (
      <img
        src={url}
        alt={name}
        onError={() => setBroken(true)}
        className={`shrink-0 object-cover ${className}`}
      />
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className} ${emojiClassName}`}
      aria-label={name}
    >
      {emoji}
    </span>
  );
}
