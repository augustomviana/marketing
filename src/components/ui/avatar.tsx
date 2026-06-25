
//frontend/src/components/ui/avatar.tsx
import React from "react";

interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export function Avatar({ children, className = "", ...props }: AvatarProps) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-full bg-gray-300 text-gray-700 select-none overflow-hidden ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

interface AvatarImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {}

export function AvatarImage(props: AvatarImageProps) {
  return <img className="w-full h-full object-cover rounded-full" {...props} />;
}

interface AvatarFallbackProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function AvatarFallback({ children, ...props }: AvatarFallbackProps) {
  return (
    <div className="text-sm font-semibold" {...props}>
      {children}
    </div>
  );
}
