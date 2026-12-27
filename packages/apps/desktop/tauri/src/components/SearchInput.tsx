import type { FC } from 'react';
import { PiMagnifyingGlass } from 'react-icons/pi';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  className?: string;
}

const SearchInput: FC<SearchInputProps> = ({
  value,
  onChange,
  label,
  placeholder,
  className = '',
}) => (
  <div className={`relative ${className}`}>
    <PiMagnifyingGlass
      aria-hidden="true"
      className="text-base-content/40 pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
    />
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label={label}
      className="border-base-content/10 bg-base-200/50 focus:border-primary/50 w-full rounded-xl border py-2.5 pr-4 pl-10 text-sm transition-colors outline-none"
    />
  </div>
);

export default SearchInput;
