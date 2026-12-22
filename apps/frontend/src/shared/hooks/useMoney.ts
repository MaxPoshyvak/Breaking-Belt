'use client';

import { useFormatter } from 'next-intl';

/** Cents to text such as `$1,240` or `$0.70`. */
export const useMoney = () => {
    const format = useFormatter();
    return (cents: number): string =>
        format.number(cents / 100, {
            style: 'currency',
            currency: 'USD',
            currencyDisplay: 'narrowSymbol',
            trailingZeroDisplay: 'stripIfInteger',
        });
};
