import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthStore } from './auth.store';
import type { AuthenticatedUser } from './models/authenticated-user.model';

const STORAGE_KEY = 'nts.auth.session';

function makeJwt(expSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({ sub: 'user-id', role: 'ADMIN', exp: expSeconds }));
  return `${header}.${payload}.signature`;
}

const user: AuthenticatedUser = {
  id: 'user-id',
  email: 'admin@nts.local',
  firstName: 'Admin',
  lastName: 'NTS',
  role: 'ADMIN',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const futureExp = Math.floor(Date.now() / 1000) + 3600;
const pastExp = Math.floor(Date.now() / 1000) - 60;

describe('AuthStore', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  it('guarda la sesión en sessionStorage y la rehidrata', () => {
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: makeJwt(futureExp), user });

    expect(sessionStorage.getItem(STORAGE_KEY)).toContain('admin@nts.local');

    TestBed.resetTestingModule();
    const restored = TestBed.inject(AuthStore);
    expect(restored.isAuthenticated()).toBe(true);
    expect(restored.user()).toEqual(user);
  });

  it('expone el rol y si el usuario es administrador', () => {
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: makeJwt(futureExp), user });

    expect(store.isAdmin()).toBe(true);
    expect(store.role()).toBe('ADMIN');
  });

  it('detecta el token expirado a partir del claim exp', () => {
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: makeJwt(pastExp), user });

    expect(store.isTokenExpired()).toBe(true);
  });

  it('no marca como expirado un token vigente', () => {
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: makeJwt(futureExp), user });

    expect(store.isTokenExpired()).toBe(false);
  });

  it('limpia señales y almacenamiento con clear()', () => {
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: makeJwt(futureExp), user });

    store.clear();

    expect(store.isAuthenticated()).toBe(false);
    expect(store.user()).toBeNull();
    expect(store.accessToken()).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('ignora y elimina una sesión corrupta almacenada', () => {
    sessionStorage.setItem(STORAGE_KEY, '{no-es-json');
    const store = TestBed.inject(AuthStore);

    expect(store.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
