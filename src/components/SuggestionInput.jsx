import { useEffect, useId, useRef, useState } from 'react';
import { nextSuggestionIndex } from '../lib/suggestions.js';

export default function SuggestionInput({
  id, label, listLabel = 'Sugestões', value, onChange, onSelect, items, inputRef,
  enabled = true, disabled = false, maxLength = 200, placeholder,
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listRef = useRef(null);
  const localInput = useRef(null);
  const input = inputRef ?? localInput;
  const listId = useId();
  const visible = enabled && !disabled && open && items.length > 0;
  const activeItem = visible ? items[active] : undefined;

  useEffect(() => {
    if (activeItem) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active, activeItem]);

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function choose(item, submit = true) {
    input.current?.focus({ preventScroll: true });
    onChange(item.value);
    close();
    if (submit) onSelect?.(item.value);
  }

  function keyDown(event) {
    if (disabled || event.nativeEvent.isComposing) return;
    if (event.key === 'Tab' && visible && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey
      && (activeItem || items[0]).value !== value) {
      event.preventDefault();
      choose(activeItem || items[0], false);
    } else if (enabled && items.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      setActive(index => nextSuggestionIndex(index, event.key, items.length));
    } else if (event.key === 'Enter' && activeItem) {
      event.preventDefault();
      choose(activeItem);
    } else if (event.key === 'Escape') {
      if (visible) event.preventDefault();
      close();
    }
  }

  return <div className="answer-combobox">
    <input id={id} ref={input} value={value} maxLength={maxLength} autoComplete="off" autoCorrect="off" autoCapitalize="off"
      spellCheck={false} aria-label={label} placeholder={placeholder} disabled={disabled}
      role={enabled ? 'combobox' : undefined} aria-autocomplete={enabled ? 'list' : undefined}
      aria-description={enabled ? 'Tab para completar, Enter para enviar' : undefined}
      aria-expanded={enabled ? visible : undefined} aria-controls={visible ? listId : undefined}
      aria-activedescendant={activeItem ? `${listId}-${active}` : undefined}
      onChange={event => {
        onChange(event.target.value);
        if (listRef.current) listRef.current.scrollTop = 0;
        setActive(-1);
        setOpen(true);
      }}
      onKeyDown={keyDown} onFocus={() => setOpen(true)} onBlur={close} />
    {visible && <ul ref={listRef} id={listId} className="answer-suggestions" role="listbox" aria-label={listLabel}>
      {items.map((item, index) => <li key={item.key} id={`${listId}-${index}`} role="option" aria-selected={index === active}
        translate="no" className={index === active ? 'is-active' : ''} onPointerDown={event => event.preventDefault()}
        onMouseDown={event => event.preventDefault()} onPointerMove={() => setActive(index)}
        onClick={() => choose(item)}>{item.label}</li>)}
    </ul>}
  </div>;
}
