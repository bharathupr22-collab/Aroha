import React from "react";

export function YouTubeIcon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M21.582 7.042c-.25-.94-.988-1.68-1.928-1.932C17.954 4.667 12 4.667 12 4.667s-5.954 0-7.654.443c-.94.252-1.678.992-1.928 1.932C2 8.742 2 12 2 12s0 3.258.418 4.958c.25.94.988 1.68 1.928 1.932 1.7.443 7.654.443 7.654.443s5.954 0 7.654-.443c.94-.252 1.678-.992 1.928-1.932C22 15.258 22 12 22 12s0-3.258-.418-4.958z"
        fill="#FF0000"
      />
      <polygon points="9.75,15.02 15.5,12 9.75,8.98" fill="#FFFFFF" />
    </svg>
  );
}
