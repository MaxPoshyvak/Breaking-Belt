import { notFound } from 'next/navigation';

/** Unknown addresses get our own page in the right language. */
const UnknownPage = () => notFound();

export default UnknownPage;
