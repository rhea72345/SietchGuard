import { CLERK_KEY } from './config.js';
import { showGuide } from './demo.js';

export const PAGES = { admin: 'admin.html', driver: 'driver.html', resident: 'resident.html' };

export async function loadClerk() {
  if (!CLERK_KEY) throw new Error('Real accounts are not connected yet. Use a demo login below.');
  const domain = atob(CLERK_KEY.split('_')[2]).slice(0, -1);
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://${domain}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-clerk-publishable-key', CLERK_KEY);
    script.onload = resolve;
    script.onerror = () => reject(new Error('Could not reach the login service'));
    document.head.appendChild(script);
  });
  await window.Clerk.load();
  return window.Clerk;
}

export async function requireRole(role) {
  const demo = JSON.parse(sessionStorage.getItem('demo'));
  if (demo) {
    if (demo.role !== role) {
      location.replace('index.html');
      await new Promise(() => {});
    }
    document.getElementById('logout').onclick = () => {
      sessionStorage.removeItem('demo');
      location.href = 'index.html';
    };
    showGuide(demo);
    return demo;
  }
  const clerk = await loadClerk();
  const data = clerk.user?.publicMetadata;
  if (data?.role !== role) {
    location.replace('index.html');
    await new Promise(() => {});
  }
  document.getElementById('logout').onclick = async () => {
    await clerk.signOut();
    location.href = 'index.html';
  };
  return { ...data, id: clerk.user.id };
}
