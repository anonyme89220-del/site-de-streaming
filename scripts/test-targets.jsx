/**
 * Point d'entrée unique des composants testés.
 *
 * Ce fichier est bundlé par esbuild (`.test/targets.mjs`) et chargé par les
 * harnais APRÈS installation du DOM jsdom. C'est indispensable : react-router-dom
 * fait `import * as ReactDOM from 'react-dom'`, or react-dom fige ses drapeaux
 * de détection (`canUseDOM`, `isInputEventSupported`) à son initialisation.
 * Comme tout `import` ESM est hoisté au-dessus des instructions, un harnais qui
 * importerait l'app statiquement chargerait react-dom sans `document` → React
 * basculerait sur son polyfill IE et aucun `onChange` ne se déclencherait.
 */
export { LibraryProvider, useLibrary } from '../src/context/LibraryContext';
export { ProfilesProvider, useProfiles, avatarUrl, defaultAvatar, isAvatarId, CLASSIC_AVATARS, MAX_PROFILES, GUEST_ID, useAvatars, loadAvatars } from '../src/context/ProfilesContext';
export { default as MediaRow } from '../src/components/MediaRow';
export { default as ChannelRail } from '../src/components/ChannelRail';
export { default as ChannelCard } from '../src/components/ChannelCard';
export { default as ChannelLogo } from '../src/components/ChannelLogo';
export { default as AvatarPicker } from '../src/components/AvatarPicker';
export { default as ProfileMenu } from '../src/components/ProfileMenu';
export { default as ProfilesPage } from '../src/pages/Profiles';
export { default as App } from '../src/App';
export { default as ErrorBoundary } from '../src/components/ErrorBoundary';
export { default as NavPills } from '../src/components/NavPills';
export { default as BottomDock } from '../src/components/BottomDock';
export { default as Clips } from '../src/pages/Clips';
export { default as Hero } from '../src/components/Hero';
export { default as Header } from '../src/components/Header';
export { resolveLogo, channelInitials, channelTheme, hasRealLogo, logoCoverage } from '../src/lib/logos';
export { avatarSrc, assetUrl, assetBase } from '../src/lib/site';
export { default as Splash } from '../src/components/Splash';
export { default as PlatformRail } from '../src/components/PlatformRail';
export { default as PlatformPage } from '../src/pages/Platform';
export { default as SearchPage } from '../src/pages/Search';
export { PLATFORMS, FEATURED, SHOW_GATE_ON_START } from '../src/config';
export { default as AvatarImg } from '../src/components/AvatarImg';
