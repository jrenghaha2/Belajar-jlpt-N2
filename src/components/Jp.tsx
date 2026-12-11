import type {ComponentPropsWithoutRef, ElementType} from 'react';

export type JpProps<T extends ElementType = 'span'> = {
  as?: T;
  className?: string;
  lang?: string;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'className' | 'lang'>;

/**
 * Semantic wrapper for Japanese text that enforces `lang="ja"` and the `.jp` font class.
 */
export function Jp<T extends ElementType = 'span'>({
  as,
  className,
  lang = 'ja',
  ...rest
}: JpProps<T>) {
  const Component = (as || 'span') as ElementType;
  const mergedClassName = className ? `jp ${className}` : 'jp';
  return <Component lang={lang} className={mergedClassName} {...rest} />;
}
