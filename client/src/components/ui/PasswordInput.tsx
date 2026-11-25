import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type InputHTMLAttributes,
  type Ref,
} from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { Input } from './Field';

const hasText = (v: unknown) => v != null && String(v).length > 0;

/**
 * A password field, masked by default, with an eye button that shows or hides what was typed.
 * The button appears only once the field holds text; emptying the field (or resetting its form)
 * hides it again and re-masks the value. The value never leaves the field; the button only
 * switches the input between `password` and `text`.
 */
export function PasswordInput({
  className = '',
  ref,
  onInput,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { ref?: Ref<HTMLInputElement> }) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement, []);

  const [typed, setTyped] = useState(() => hasText(rest.defaultValue));
  const [visible, setVisible] = useState(false);
  // A controlled field reports its value through props; an uncontrolled one through input events.
  const filled = rest.value !== undefined ? hasText(rest.value) : typed;
  const shown = filled && visible;
  const Icon = shown ? EyeOff : Eye;

  // `form.reset()` empties the field without an input event.
  const { defaultValue } = rest;
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const onReset = () => {
      setTyped(hasText(defaultValue));
      setVisible(false);
    };
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  }, [defaultValue]);

  return (
    // The wrapper takes the field's `dir` so the padding and the button sit on the same side.
    <div className="relative" dir={rest.dir}>
      <Input
        {...rest}
        ref={inputRef}
        type={shown ? 'text' : 'password'}
        onInput={(e) => {
          const empty = e.currentTarget.value.length === 0;
          setTyped(!empty);
          if (empty) setVisible(false);
          onInput?.(e);
        }}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        className={`pe-11 ${className}`}
      />
      {filled && (
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={shown ? t('admin', 'hidePassword') : t('admin', 'showPassword')}
          aria-pressed={shown}
          aria-controls={rest.id}
          disabled={rest.disabled}
          className="absolute inset-y-0 inset-e-0 flex w-11 items-center justify-center text-muted transition-colors duration-200 hover:text-charcoal focus-visible:text-forest disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Icon className="size-4.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
