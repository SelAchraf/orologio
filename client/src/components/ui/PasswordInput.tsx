import { useState, type InputHTMLAttributes, type Ref } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { Input } from './Field';

/**
 * A password field, masked by default, with an eye button that shows or hides what was typed.
 * The value never leaves the field; the button only switches the input between `password` and `text`.
 */
export function PasswordInput({
  className = '',
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { ref?: Ref<HTMLInputElement> }) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    // The wrapper takes the field's `dir` so the padding and the button sit on the same side.
    <div className="relative" dir={rest.dir}>
      <Input
        {...rest}
        type={visible ? 'text' : 'password'}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        className={`pe-11 ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t('admin', 'hidePassword') : t('admin', 'showPassword')}
        aria-pressed={visible}
        aria-controls={rest.id}
        disabled={rest.disabled}
        className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-muted transition-colors duration-200 hover:text-charcoal focus-visible:text-forest disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Icon className="size-4.5" aria-hidden="true" />
      </button>
    </div>
  );
}
