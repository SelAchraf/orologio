// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '@/lib/i18n/provider';
import { ToastProvider } from './Toast';
import { useToast } from './toast-context';

afterEach(cleanup);

function Trigger() {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        toast.show({
          title: 'Ajouté au panier',
          description: 'Presage — quantité : 2',
          action: { label: 'Voir le panier', to: '/fr/cart' },
        })
      }
    >
      Add
    </button>
  );
}

function renderToasts() {
  render(
    <MemoryRouter>
      <I18nProvider locale="fr">
        <ToastProvider>
          <Trigger />
        </ToastProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}

describe('ToastProvider (D-050)', () => {
  it('announces the toast in a polite live region without taking focus', async () => {
    const user = userEvent.setup();
    renderToasts();
    const region = screen.getByRole('status');
    expect(region).toHaveProperty('ariaLive', 'polite');

    const trigger = screen.getByRole('button', { name: 'Add' });
    await user.click(trigger);

    expect(region.textContent).toContain('Ajouté au panier');
    expect(region.textContent).toContain('Presage — quantité : 2');
    expect(screen.getByRole('link', { name: 'Voir le panier' }).getAttribute('href')).toBe(
      '/fr/cart',
    );
    expect(document.activeElement).toBe(trigger);
  });

  it('closes with its close button', async () => {
    const user = userEvent.setup();
    renderToasts();
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: 'Fermer la notification' }));
    await waitFor(() => expect(screen.queryByText('Ajouté au panier')).toBeNull());
  });
});
