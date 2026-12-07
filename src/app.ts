// etat partage de l'application (navigation, demandes inter-pages)

export type Route = 'play' | 'four' | 'online' | 'review' | 'learn' | 'profile';

export const app = {
  pendingFen: null as string | null,
  pendingLabel: '',
  reviewId: null as string | null,
  navigate: (_route: Route) => {},
  refresh: () => {},
};
