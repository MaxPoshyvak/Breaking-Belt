import { useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/Button';

interface Props {
    labelId: string;
    isOn: boolean;
    onChange: (isOn: boolean) => void;
}

export const OnOffSwitch = ({ labelId, isOn, onChange }: Props) => {
    const t = useTranslations('sound');
    return (
        <div role="group" aria-labelledby={labelId} className="flex gap-2">
            {[false, true].map((value) => (
                <Button key={String(value)} className="tile" aria-pressed={value === isOn} onClick={() => onChange(value)}>
                    {t(value ? 'on' : 'off')}
                </Button>
            ))}
        </div>
    );
};
