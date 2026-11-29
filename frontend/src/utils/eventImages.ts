// Curated high-resolution architectural & event photography matching EventFlow's design language
export const EVENT_IMAGES = {
  // Hero and Featured showcase images (matching reference screenshots)
  heroBackdrop: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=1920&q=85',
  lightTunnel: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=80',
  glassFacade: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
  neonInterior: 'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=1200&q=80',
  honeycombCeiling: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80',
  fiberOptics: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
  skyscraperLights: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80',
  lightTrails: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1200&q=80',
  stageAuditorium: 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=1200&q=80',
  workshopCrowd: 'https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=1200&q=80',
};

// Fallback pool by index or event title
const IMAGE_COLLECTION = [
  EVENT_IMAGES.lightTunnel,
  EVENT_IMAGES.glassFacade,
  EVENT_IMAGES.neonInterior,
  EVENT_IMAGES.honeycombCeiling,
  EVENT_IMAGES.fiberOptics,
  EVENT_IMAGES.skyscraperLights,
  EVENT_IMAGES.lightTrails,
  EVENT_IMAGES.stageAuditorium,
];

export function getEventImageUrl(title?: string, id?: number): string {
  if (id !== undefined && id > 0) {
    return IMAGE_COLLECTION[(id - 1) % IMAGE_COLLECTION.length];
  }
  if (!title) return IMAGE_COLLECTION[0];

  const lower = title.toLowerCase();
  if (lower.includes('cloud') || lower.includes('ai') || lower.includes('summit')) {
    return EVENT_IMAGES.lightTunnel;
  }
  if (lower.includes('cyber') || lower.includes('security') || lower.includes('workshop')) {
    return EVENT_IMAGES.glassFacade;
  }
  if (lower.includes('react') || lower.includes('web') || lower.includes('masterclass')) {
    return EVENT_IMAGES.neonInterior;
  }
  if (lower.includes('design') || lower.includes('light') || lower.includes('architecture')) {
    return EVENT_IMAGES.honeycombCeiling;
  }
  return IMAGE_COLLECTION[Math.abs(title.length) % IMAGE_COLLECTION.length];
}
