// src/components/Input.tsx
import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// Define the props for the Input component, extending standard input attributes
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label: string;
    id: string;
    error?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
    ({ label, id, error, className, type, ...props }, ref) => {
        const [showSecret, setShowSecret] = useState(false);
        const isPassword = type === 'password';
        const resolvedType = isPassword && showSecret ? 'text' : type;
        const errorId = error ? `${id}-error` : undefined;
        return (
            <div className="w-full">
                <label htmlFor={id} className="mb-2 block text-sm font-medium text-muted">
                    {label}
                </label>
                <div className="relative">
                    <input
                        id={id}
                        ref={ref}
                        type={resolvedType}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={errorId}
                        className={`w-full rounded-xl border bg-surface-secondary/70 px-4 py-3 text-foreground placeholder-faint shadow-glass-sm transition-all duration-200 focus:outline-none ${isPassword ? 'pr-11' : ''} ${error
                            ? 'border-danger focus:border-danger focus:ring-2 focus:ring-danger/40'
                            : 'border-line/30 focus:border-brand focus:ring-2 focus:ring-brand/50'
                            } ${className ?? ''}`}
                        {...props}
                    />
                    {isPassword && (
                        <button
                            type="button"
                            onClick={() => setShowSecret((prev) => !prev)}
                            aria-label={showSecret ? 'Hide value' : 'Show value'}
                            aria-pressed={showSecret}
                            aria-controls={id}
                            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-faint transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
                        >
                            {showSecret ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                        </button>
                    )}
                </div>
                {error && (
                    <p id={errorId} className="mt-1.5 text-sm text-danger" role="alert">{error}</p>
                )}
            </div>
        );
    }
);

Input.displayName = 'Input';

export default Input;
