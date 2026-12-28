import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { SETUP_STEPS, useGoToStep, useShopSetup, type SetupStep } from '../../hooks/useShopSetup';
import { MENU_BUTTON_ID, isMainPage, SETUP, SETUP_ACTION_ID, SETUP_NAV_ID } from '../../lib/shopSetup';
import { useAuthStore } from '../../stores/authStore';
import { useWalkthroughStore } from '../../stores/walkthroughStore';
import { WalkthroughTooltip } from './WalkthroughTooltip';

/** The page a step is done from; there the tip points at its button */
const STEP_PAGE: Record<SetupStep, string> = {
  branch: '/app/branches',
  payment: '/app/branch-info/payments',
  services: '/app/pricing',
};

/**
 * The getting-started guide: one tip for the step the shop is on, until the
 * owner follows or closes it. It moves on by itself when a step is saved.
 */
export function SetupGuide() {
  const { pathname } = useLocation();
  const { step, canDo } = useShopSetup();
  const user = useAuthStore((s) => s.user);
  const { isClosed, closeStep, skipGuide } = useWalkthroughStore();
  const go = useGoToStep();
  const userId = user?.id ? String(user.id) : null;

  const close = useCallback(() => {
    if (userId && step) closeStep(userId, step);
  }, [userId, step, closeStep]);

  if (!userId || !step || !canDo || isClosed(userId, step)) return null;
  // Not where it would interrupt: a smaller page, or the form for the step itself
  if (!isMainPage(pathname) || pathname === '/app/branches/create') return null;

  const s = SETUP[step];
  return (
    <WalkthroughTooltip
      key={step}
      targets={pathname === STEP_PAGE[step] ? [SETUP_ACTION_ID] : [SETUP_NAV_ID[step], SETUP_ACTION_ID, MENU_BUTTON_ID]}
      progress={`Step ${SETUP_STEPS.indexOf(step) + 1} of ${SETUP_STEPS.length}`}
      title={s.title}
      content={s.description}
      action={s.action}
      onAction={() => {
        close();
        go(step);
      }}
      onClose={close}
      onSkip={() => skipGuide(userId)}
    />
  );
}
