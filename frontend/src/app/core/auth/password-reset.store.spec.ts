import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PasswordResetStore } from './password-reset.store';

describe('PasswordResetStore', () => {
  let store: PasswordResetStore;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    store = TestBed.inject(PasswordResetStore);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('guarda el email y descarta cualquier código verificado anterior', () => {
    store.setEmail('user@nts.local');
    store.setVerifiedCode('12345');

    store.setEmail('otro@nts.local');

    expect(store.email()).toBe('otro@nts.local');
    expect(store.verifiedCode()).toBeNull();
  });

  it('guarda el código verificado y limpia todo el estado', () => {
    store.setEmail('user@nts.local');
    store.setVerifiedCode('12345');

    expect(store.email()).toBe('user@nts.local');
    expect(store.verifiedCode()).toBe('12345');

    store.clear();

    expect(store.email()).toBeNull();
    expect(store.verifiedCode()).toBeNull();
  });
});
