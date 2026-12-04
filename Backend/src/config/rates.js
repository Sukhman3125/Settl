class Rate {
    constructor(Limit, WindowSeconds) {
        this.Limit = Limit;
        this.WindowSeconds = WindowSeconds;
    }
}

export const DEFAULT_RATE = new Rate(15, 10);

export const STRICT_RATE = new Rate(5, 15);

export const LENIENT_RATE = new Rate(30, 10);