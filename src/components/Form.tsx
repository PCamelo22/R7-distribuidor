"use client";
import { startTransition } from "react";

/**
 * <form> que chama a action sem o reset automático do React 19.
 * Assim, se o servidor devolver erro, o usuário não perde o que digitou.
 */
export function Form({ action, ...props }: Omit<React.ComponentProps<"form">, "action" | "onSubmit"> & { action: (fd: FormData) => void }) {
  return (
    <form
      {...props}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    />
  );
}
