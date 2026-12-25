import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
export default function ThemeToggle({ label = false }: { label?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  return <Button variant="ghost" size={label ? 'default' : 'icon'} className={label ? 'w-full justify-start text-xs' : 'h-9 w-9'} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
    {dark ? <Sun className="h-4 w-4"/> : <Moon className="h-4 w-4"/>}{label && <span className="ml-2">{dark ? 'Light mode' : 'Dark mode'}</span>}
  </Button>;
}
