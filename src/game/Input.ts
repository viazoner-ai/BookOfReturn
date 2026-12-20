export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  public mouseDX = 0;
  public mouseDY = 0;
  public wheelDelta = 0;
  public fireDown = false;
  public altDown = false;
  public fireJustPressed = false;
  public altJustPressed = false;
  public fireJustReleased = false;
  public altJustReleased = false;
  public pointerLocked = false;
  private dragging = false;
  private rmbPendingUnlocked = false;
  private rmbDragDist = 0;
  private lastX = 0;
  private lastY = 0;
  private target: HTMLElement | null = null;
  private active = false;
  private onLockChange?: (locked: boolean) => void;

  public attach(el: HTMLElement, onLockChange?: (locked: boolean) => void): void {
    this.target = el;
    this.onLockChange = onLockChange;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('blur', this.handleBlur);
    el.addEventListener('mousedown', this.handleMouseDown);
    el.addEventListener('wheel', this.handleWheel, { passive: true });
    el.addEventListener('contextmenu', this.handleContext);
    document.addEventListener('pointerlockchange', this.handlePointerLock);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('blur', this.handleBlur);
    if (this.target) {
      this.target.removeEventListener('mousedown', this.handleMouseDown);
      this.target.removeEventListener('wheel', this.handleWheel);
      this.target.removeEventListener('contextmenu', this.handleContext);
    }
    document.removeEventListener('pointerlockchange', this.handlePointerLock);
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.keys.clear();
      this.justPressed.clear();
      this.fireDown = false;
      this.altDown = false;
      this.fireJustReleased = false;
      this.altJustReleased = false;
      this.dragging = false;
      this.rmbPendingUnlocked = false;
      this.rmbDragDist = 0;
      this.mouseDX = 0;
      this.mouseDY = 0;
    }
  }

  public requestLock(): void {
    if (!this.target || typeof this.target.requestPointerLock !== 'function') return;
    try {
      const res = this.target.requestPointerLock() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // Fallback drag/arrow look stays available
    }
  }

  public exitLock(): void {
    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }

  public isDown(code: string): boolean {
    return this.keys.has(code);
  }

  public consume(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  public endFrame(): void {
    this.justPressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheelDelta = 0;
    this.fireJustPressed = false;
    this.altJustPressed = false;
    this.fireJustReleased = false;
    this.altJustReleased = false;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (this.active && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.active) return;
    if (e.button === 0) {
      if (!this.pointerLocked) {
        this.requestLock();
      }
      this.fireDown = true;
      this.fireJustPressed = true;
    } else if (e.button === 2) {
      if (this.pointerLocked) {
        this.altDown = true;
        this.altJustPressed = true;
      } else {
        this.dragging = true;
        this.rmbPendingUnlocked = true;
        this.rmbDragDist = 0;
        this.altDown = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    } else if (e.button === 1 && !this.pointerLocked) {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.fireDown = false;
      this.fireJustReleased = true;
    }
    if (e.button === 2) {
      this.altJustReleased = true;
      if (this.rmbPendingUnlocked && this.rmbDragDist < 8) {
        this.altJustPressed = true;
      }
      this.rmbPendingUnlocked = false;
      this.altDown = false;
      this.dragging = false;
    }
    if (e.button === 1) this.dragging = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.active) return;
    if (this.pointerLocked) {
      // Guard against browser pointer-lock spike frames
      if (Math.abs(e.movementX) < 350 && Math.abs(e.movementY) < 350) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      }
    } else if (this.dragging) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.rmbDragDist += Math.hypot(dx, dy);
      // Keep RMB held during unlocked camera-drag so charge attacks (notably
      // Archmage supers) can charge while the player aims. A drag still won't
      // count as an RMB tap because rmbDragDist is checked on mouseup.
      this.mouseDX += dx * 1.4;
      this.mouseDY += dy * 1.4;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.active) return;
    this.wheelDelta += Math.sign(e.deltaY);
  };

  private handleContext = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.fireDown = false;
    this.altDown = false;
    this.dragging = false;
  };

  private handlePointerLock = (): void => {
    this.pointerLocked = document.pointerLockElement === this.target;
    this.onLockChange?.(this.pointerLocked);
  };
}
