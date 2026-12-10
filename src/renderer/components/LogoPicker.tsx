/** Permite usar el logo real de cualquier servicio subiendo su imagen. */
import React, { useState } from 'react';
import { ImageSquare, Trash } from '@phosphor-icons/react';

const LOGO_SIZE = 64; // pequeño a propósito: se guarda dentro de la bóveda cifrada

/** Reduce la imagen a un cuadrado de 64 px, sin recortarla. */
function shrinkImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('No se pudo leer esa imagen. Prueba con un PNG o JPG.'));
    const reader = new FileReader();
    reader.onerror = fail;
    reader.onload = () => {
      const image = new Image();
      image.onerror = fail;
      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = LOGO_SIZE;
        const width = image.width || LOGO_SIZE;
        const height = image.height || LOGO_SIZE;
        const scale = Math.min(LOGO_SIZE / width, LOGO_SIZE / height);
        const context = canvas.getContext('2d')!;
        context.imageSmoothingQuality = 'high';
        context.drawImage(
          image,
          (LOGO_SIZE - width * scale) / 2,
          (LOGO_SIZE - height * scale) / 2,
          width * scale,
          height * scale
        );
        resolve(canvas.toDataURL('image/webp', 0.9));
      };
      image.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export const LogoPicker: React.FC<{
  logo?: string;
  onChange: (logo: string | undefined) => void;
}> = ({ logo, onChange }) => {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="btn-titanium px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer focus-within:ring-2 focus-within:ring-brass-400">
        <ImageSquare size={15} weight="duotone" />
        {logo ? 'Cambiar logo' : 'Subir logo'}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setError(null);
            try {
              onChange(await shrinkImage(file));
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        />
      </label>
      {logo && (
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="text-xs text-slate-400 hover:text-coral-300 flex items-center gap-1"
        >
          <Trash size={14} weight="duotone" />
          Quitar
        </button>
      )}
      <span className={`text-[11px] ${error ? 'text-coral-300' : 'text-slate-500'}`} role="status">
        {error ?? (logo ? 'Logo propio' : '¿No aparece su logo? Sube la imagen.')}
      </span>
    </div>
  );
};
