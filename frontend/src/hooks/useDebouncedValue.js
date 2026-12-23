import { useEffect, useState } from 'react';

/** `value`, but only after it has stopped changing for `ms`. */
export default function useDebouncedValue(value, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}
