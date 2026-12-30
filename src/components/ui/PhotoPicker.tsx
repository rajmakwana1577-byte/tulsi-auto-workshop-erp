import React, { useRef } from 'react';
import { Camera, Trash2 } from 'lucide-react';

interface PhotoPickerProps {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  label?: string;
}

/** Compress image client-side so IndexedDB stays fast & lean */
async function compressImage(file: File, maxDim = 900, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const PhotoPicker: React.FC<PhotoPickerProps> = ({ value, onChange, label = 'ફોટો ઉમેરો' }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImage(file);
      onChange(dataUrl);
    } catch {
      onChange(null);
    }
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={handleFile}
      />
      {value ? (
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <img
            src={value}
            alt="જોડાણ"
            style={{
              width: 84,
              height: 84,
              borderRadius: 10,
              objectFit: 'cover',
              border: '1px solid var(--border-strong)',
            }}
          />
          <button
            type="button"
            onClick={() => onChange(null)}
            style={{
              position: 'absolute',
              top: -6,
              right: -6,
              width: 24,
              height: 24,
              borderRadius: '50%',
              background: 'var(--danger)',
              color: '#fff',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label="ફોટો દૂર કરો"
          >
            <Trash2 size={12} />
          </button>
        </div>
      ) : null}
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => inputRef.current?.click()}>
        <Camera size={16} />
        {value ? 'ફોટો બદલો' : label}
      </button>
    </div>
  );
};
