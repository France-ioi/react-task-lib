import {useEffect, useId, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {useLibTranslation} from '../react/context';
import {Button} from './Button';
import {Collapse} from './Collapse';
import {faChevronDown, faChevronUp, faCompress, faExpand, faXmark} from '@fortawesome/free-solid-svg-icons';
import {Icon} from './icons';
import {Modal} from './Modal';
import {Tutorial, useTutorialSlides} from './Tutorial';

export interface BlockProps {
  title: ReactNode;
  children?: ReactNode;
  /** Id of a page section holding tutorial slides (see Tutorial): adds a "show explanations" toggle. */
  tutorial?: string;
  /** The header toggles the content (default true). */
  collapsible?: boolean;
  defaultOpen?: boolean;
  /** Adds a close button; with `closeConfirmText`, closing asks for confirmation. */
  onClose?: () => void;
  closeConfirmText?: ReactNode;
  /** Adds a button showing the block (header included) over the whole browser screen. */
  fullscreenable?: boolean;
  className?: string;
}

// Vendor-prefixed Fullscreen API (Safari < 16.4).
type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => void;
};
type FullscreenElement = HTMLElement & {webkitRequestFullscreen?: () => void};

const fullscreenElement = () => {
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
};

/** Puts the whole page in browser full screen; false when not allowed (e.g. iframe without allowfullscreen). */
function requestPageFullscreen(): boolean {
  const doc = document as FullscreenDocument;
  const root = document.documentElement as FullscreenElement;
  try {
    if (doc.fullscreenEnabled && root.requestFullscreen) {
      root.requestFullscreen().catch(() => undefined);
      return true;
    }
    if (doc.webkitFullscreenEnabled && root.webkitRequestFullscreen) {
      root.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // Not allowed: the block still covers the viewport.
  }
  return false;
}

function exitPageFullscreen() {
  if (!fullscreenElement()) return;
  const doc = document as FullscreenDocument;
  if (doc.exitFullscreen) doc.exitFullscreen().catch(() => undefined);
  else doc.webkitExitFullscreen?.();
}

/** A white section with a green title: the main layout block of tasks (v3 Collapsable + .main-block). */
export function Block({
  title,
  children,
  tutorial,
  collapsible = true,
  defaultOpen = true,
  onClose,
  closeConfirmText,
  fullscreenable = false,
  className,
}: BlockProps) {
  const t = useLibTranslation();
  const contentId = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  // Whether entering full screen also put the page in browser full screen.
  const nativeFullscreen = useRef(false);
  const hasTutorial = useTutorialSlides(tutorial).length > 0;
  const canCollapse = collapsible && !fullscreen;
  const actionCount = Number(collapsible) + Number(fullscreenable) + Number(!!onClose);

  // The block covers the viewport (CSS) while the page itself goes to browser full screen: keeping
  // the page as the fullscreen element lets modals and popups rendered in document.body show up.
  useEffect(() => {
    if (!fullscreen) return undefined;
    const onFullscreenChange = () => {
      if (!fullscreenElement()) setFullscreen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Esc') setFullscreen(false);
    };
    if (nativeFullscreen.current) {
      document.addEventListener('fullscreenchange', onFullscreenChange);
      document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    }
    document.addEventListener('keydown', onKeyDown);
    document.body.classList.add('fioi-block-fullscreen-open');
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('fioi-block-fullscreen-open');
      if (nativeFullscreen.current) exitPageFullscreen();
    };
  }, [fullscreen]);

  // The option removed while in full screen (e.g. another version): back to the page.
  if (fullscreen && !fullscreenable) setFullscreen(false);

  const close = () => {
    setConfirmClose(false);
    setFullscreen(false);
    onClose?.();
  };

  return (
    <section className={`fioi-block${fullscreen ? ' fioi-block--fullscreen' : ''}${className ? ` ${className}` : ''}`}>
      <div
        className={`fioi-block__header${canCollapse ? ' fioi-block__header--collapsible' : ''}`}
        // Number of icon buttons on the right, for the tutorial toggle to stay clear of them.
        style={{'--fioi-block-actions': actionCount} as CSSProperties}
        onClick={canCollapse ? () => setOpen(!open) : undefined}
      >
        <h2 className="fioi-block__title">{title}</h2>
        {hasTutorial ? (
          <button
            type="button"
            className="fioi-block__tutorial-toggle"
            aria-expanded={tutorialOpen}
            onClick={(event) => {
              event.stopPropagation();
              if (!tutorialOpen) setOpen(true);
              setTutorialOpen(!tutorialOpen);
            }}
          >
            {tutorialOpen ? t('tutorial.hide') : t('tutorial.show')}
            <Icon icon={tutorialOpen ? faChevronUp : faChevronDown} />
          </button>
        ) : null}
        <div className="fioi-block__actions">
          {fullscreenable ? (
            <button
              type="button"
              className="fioi-block__icon-button fioi-block__fullscreen"
              aria-pressed={fullscreen}
              aria-label={fullscreen ? t('block.exit_fullscreen') : t('block.fullscreen')}
              title={fullscreen ? t('block.exit_fullscreen') : t('block.fullscreen')}
              onClick={(event) => {
                event.stopPropagation();
                if (!fullscreen) {
                  // Requested from the click handler: browsers only allow it during a user gesture.
                  nativeFullscreen.current = requestPageFullscreen();
                  setOpen(true);
                }
                setFullscreen(!fullscreen);
              }}
            >
              <Icon icon={fullscreen ? faCompress : faExpand} />
            </button>
          ) : null}
          {canCollapse ? (
            <button
              type="button"
              className="fioi-block__icon-button fioi-block__toggle"
              aria-expanded={open}
              aria-controls={contentId}
              aria-label={open ? t('block.collapse') : t('block.expand')}
              onClick={(event) => {
                event.stopPropagation();
                setOpen(!open);
              }}
            >
              <Icon icon={open ? faChevronUp : faChevronDown} />
            </button>
          ) : null}
          {onClose ? (
            <button
              type="button"
              className="fioi-block__icon-button fioi-block__close"
              aria-label={t('modal.close')}
              onClick={(event) => {
                event.stopPropagation();
                if (closeConfirmText) setConfirmClose(true);
                else close();
              }}
            >
              <Icon icon={faXmark} />
            </button>
          ) : null}
        </div>
      </div>
      <Collapse open={open} id={contentId}>
        {hasTutorial ? (
          <Collapse open={tutorialOpen}>
            <div className="fioi-block__tutorial">
              <Tutorial category={tutorial!} />
            </div>
          </Collapse>
        ) : null}
        <div className="fioi-block__body">{children}</div>
      </Collapse>
      {onClose && closeConfirmText ? (
        <Modal
          open={confirmClose}
          onClose={() => setConfirmClose(false)}
          title={t('modal.confirmation.title')}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmClose(false)}>
                {t('modal.confirmation.cancel')}
              </Button>
              <Button onClick={close}>{t('modal.confirmation.confirm')}</Button>
            </>
          }
        >
          <p>{closeConfirmText}</p>
        </Modal>
      ) : null}
    </section>
  );
}

export interface ContentBlockProps {
  title: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** A grey section with a green header bar (v3 .content-block), e.g. for the instructions. */
export function ContentBlock({title, icon, children, className}: ContentBlockProps) {
  return (
    <section className={`fioi-content-block${className ? ` ${className}` : ''}`}>
      <div className="fioi-content-block__header">
        {icon ? <span className="fioi-content-block__icon">{icon}</span> : null}
        <h2 className="fioi-content-block__title">{title}</h2>
      </div>
      <div className="fioi-content-block__body">{children}</div>
    </section>
  );
}
