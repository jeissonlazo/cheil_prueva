import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GuestSelectorComponent, type GuestSelection } from './guest-selector.component';

describe('GuestSelectorComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GuestSelectorComponent],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function create(value: GuestSelection) {
    const fixture = TestBed.createComponent(GuestSelectorComponent);
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();
    return fixture;
  }

  it('resume adultos, niños y habitaciones con singular y plural', () => {
    expect(
      create({ adults: 2, children: 0, rooms: 1 }).nativeElement.textContent,
    ).toContain('2 adultos · 1 habitación');
    expect(
      create({ adults: 1, children: 1, rooms: 2 }).nativeElement.textContent,
    ).toContain('1 adulto · 1 niño · 2 habitaciones');
  });

  it('emite el cambio desde el popover sin bajar del mínimo', async () => {
    const fixture = create({ adults: 1, children: 0, rooms: 1 });
    const received: GuestSelection[] = [];
    fixture.componentInstance.valueChange.subscribe((value) => received.push(value));

    const trigger = fixture.nativeElement.querySelector(
      '#hotel-search-guests',
    ) as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const content = document.querySelector('[data-slot="popover-content"]') as HTMLElement | null;
    expect(content).not.toBeNull();

    const removeAdult = content?.querySelector(
      'button[aria-label="Quitar adulto"]',
    ) as HTMLButtonElement | undefined;
    expect(removeAdult?.disabled).toBe(true);

    const addChild = content?.querySelector(
      'button[aria-label="Añadir niño"]',
    ) as HTMLButtonElement;
    addChild.click();

    expect(received).toEqual([{ adults: 1, children: 1, rooms: 1 }]);
  });
});
