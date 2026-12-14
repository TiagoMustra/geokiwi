import { useEffect, useRef } from 'react';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { Icon } from './Icon.jsx';

export default function PageHeading({ id, title, onBack, backLabel, children }) {
  const { locale } = useLocale();
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return <header className="page-heading">
    <button className="page-back" type="button" onClick={onBack}
      aria-label={backLabel || (locale === 'en' ? 'Back to home' : 'Voltar ao início')}>
      <Icon name="back" size={30}/>
    </button>
    <h1 id={id} ref={heading} tabIndex={-1}>{title}</h1>
    {children}
  </header>;
}
