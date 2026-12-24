import { Component, createRef, type ReactNode } from 'react';

import { findPlaces, glide, type Places } from '~/utils/glide';

type Props = { className: string; children: ReactNode };
type Before = { places: Places; focused: string | undefined } | null;

/** Only a class can look at the page right before React changes it. */
export class Motion extends Component<Props> {
  private readonly box = createRef<HTMLDivElement>();

  getSnapshotBeforeUpdate(): Before {
    const box = this.box.current;
    if (!box) return null;
    const focused = box.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.key
      : undefined;
    return { places: findPlaces(box), focused };
  }

  componentDidUpdate(_props: Props, _state: unknown, before: Before) {
    const box = this.box.current;
    if (!box || !before) return;
    if (before.focused && document.activeElement === document.body) {
      box
        .querySelector<HTMLElement>(`[data-key="${before.focused}"]`)
        ?.focus({ preventScroll: true });
    }
    glide(box, before.places);
  }

  render() {
    const { className, children } = this.props;
    return (
      <div ref={this.box} className={className}>
        {children}
      </div>
    );
  }
}
