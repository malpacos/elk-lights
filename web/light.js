// The Bluetooth connection to one light: choosing, connecting with retries, and an ordered send queue.
(function (root) {
  "use strict";

  const P = root.Protocol;
  const uuid = (short) => `0000${short}-0000-1000-8000-00805f9b34fb`;
  const SERVICE = uuid("fff0");
  const WRITE = uuid("fff3");
  const NOTIFY = uuid("fff4");
  const DEVICE_INFO = uuid("180a");
  const INFO_FIELDS = { manufacturer: uuid("2a29"), model: uuid("2a24"), firmware: uuid("2a26") };

  const ATTEMPTS = 5;
  const LINK_TIMEOUT = 20000;
  const WRITE_TIMEOUT = 5000;
  const PACKET_GAP = 100;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function withTimeout(promise, ms, what) {
    let timer;
    const limit = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${what} took longer than ${ms / 1000} s`)), ms);
    });
    return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
  }

  const short = (id) => (id.endsWith("-0000-1000-8000-00805f9b34fb") ? id.slice(4, 8) : id);

  // Events: "change" when any public field changes, "log" with detail {level, text}.
  class Light extends EventTarget {
    state = "idle"; // idle, choosing, connecting, connected, failed
    device = null;
    attempt = 0;
    attempts = ATTEMPTS;
    connectedAt = null;
    drops = 0;
    sent = 0;
    failed = 0;
    lastCommand = null; // {label, at, ok}
    writeMode = null;
    info = {};
    listening = false;
    error = null;

    #run = 0; // goes up on every open/close, so that older async work knows it is stale
    #writer = null;
    #service = null;
    #queue = [];
    #pumping = false;

    get isMelk() {
      return /^MELK/i.test(this.device?.name ?? "");
    }

    // The phone app offers scenes and stored patterns only for these models. Others misread the packets.
    get hasScenes() {
      return /^MELK-O[CT]/i.test(this.device?.name ?? "");
    }

    get hasCustom() {
      return /^MELK-O[DEGH]/i.test(this.device?.name ?? "");
    }

    #log(level, text) {
      this.dispatchEvent(new CustomEvent("log", { detail: { level, text } }));
    }

    #set(fields) {
      Object.assign(this, fields);
      this.dispatchEvent(new Event("change"));
    }

    async choose() {
      this.#set({ state: "choosing", error: null });
      let device;
      try {
        this.#log("info", `Opening Chrome's device list for names starting with ${P.PREFIXES.join(", ")}`);
        device = await navigator.bluetooth.requestDevice({
          filters: P.PREFIXES.map((namePrefix) => ({ namePrefix })),
          optionalServices: [SERVICE, DEVICE_INFO],
        });
      } catch (error) {
        this.#log("warn", `No light chosen: ${error.name}: ${error.message}`);
        const cancelled = error.name === "NotFoundError" && /cancel/i.test(error.message);
        this.#set({ state: "idle", error: cancelled ? null : error });
        return;
      }
      this.#log("info", `Chose "${device.name}" (Chrome id ${device.id})`);
      if (device.name?.includes("ELK-*")) {
        this.#set({ state: "idle", error: new Error("This model encrypts some commands, which this app does not support.") });
        return;
      }
      if (device !== this.device) {
        this.device?.removeEventListener("gattserverdisconnected", this.#onDrop);
        device.addEventListener("gattserverdisconnected", this.#onDrop);
      }
      this.#set({ device, drops: 0, sent: 0, failed: 0, lastCommand: null, info: {} });
      await this.open();
    }

    async open() {
      const run = ++this.#run;
      let lastError;
      for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
        this.#set({ state: "connecting", attempt, error: null });
        this.#log("info", `Connecting, attempt ${attempt} of ${ATTEMPTS}`);
        const started = performance.now();
        try {
          const link = await withTimeout(this.#link(), LINK_TIMEOUT, "Connecting");
          if (run !== this.#run) return;
          if (!this.device.gatt.connected) throw new Error("The light disconnected during setup");
          this.#service = link.service;
          this.#writer = link.writer;
          this.#log("ok", `Connected in ${Math.round(performance.now() - started)} ms`);
          this.#set({
            state: "connected",
            connectedAt: Date.now(),
            listening: false,
            writeMode: link.writer.properties.writeWithoutResponse ? "Without reply" : "Confirmed",
          });
          this.#enqueue({ label: "Read device details", quiet: true, work: () => this.#readDetails() });
          return;
        } catch (error) {
          if (run !== this.#run) return;
          lastError = error;
          this.#log("error", `Attempt ${attempt} failed: ${error.name}: ${error.message}`);
          this.device.gatt.disconnect();
          if (attempt < ATTEMPTS) await sleep(500 * attempt);
          if (run !== this.#run) return;
        }
      }
      this.#set({ state: "failed", error: lastError });
    }

    async #link() {
      const server = await this.device.gatt.connect();
      this.#log("info", "Link is up, looking for the light service");
      const service = await server.getPrimaryService(SERVICE);
      const writer = await service.getCharacteristic(WRITE);
      return { service, writer };
    }

    async #readDetails() {
      const names = ["read", "write", "writeWithoutResponse", "notify", "indicate"];
      for (const service of await this.device.gatt.getPrimaryServices()) {
        this.#log("info", `Service ${short(service.uuid)}`);
        for (const item of await service.getCharacteristics()) {
          this.#log("info", `  Characteristic ${short(item.uuid)}: ${names.filter((n) => item.properties[n]).join(", ")}`);
          const field = Object.keys(INFO_FIELDS).find((key) => INFO_FIELDS[key] === item.uuid);
          if (!field || !item.properties.read) continue;
          const text = new TextDecoder().decode(await item.readValue()).replace(/\0/g, "").trim();
          this.#log("info", `  ${field}: ${text}`);
          if (text) this.#set({ info: { ...this.info, [field]: text } });
        }
      }
    }

    close() {
      this.#run++;
      this.#clear();
      this.#log("info", this.state === "connecting" ? "Connecting cancelled" : "Disconnecting");
      this.#set({ state: "idle", connectedAt: null, listening: false, error: null });
      this.device?.gatt.disconnect();
    }

    #onDrop = () => {
      if (this.state !== "connected") {
        this.#log("info", "Link closed");
        return;
      }
      this.#log("warn", "The light dropped the connection, reconnecting");
      this.#clear();
      this.#set({ drops: this.drops + 1, connectedAt: null, listening: false });
      this.open();
    };

    #clear() {
      this.#writer = this.#service = null;
      this.#queue = [];
    }

    // A waiting command with the same key is replaced, so that dragging a slider sends only the newest value.
    // Quiet commands stay out of the log and the counters.
    send(label, packets, { key = null, gap = PACKET_GAP, quiet = false } = {}) {
      if (this.state !== "connected") return;
      this.#enqueue({
        label,
        key,
        quiet,
        work: async () => {
          for (const packet of packets) {
            await this.#write(packet, quiet);
            await sleep(gap);
          }
        },
      });
    }

    // Records something the page does with quiet commands.
    note(label) {
      this.#log("info", label);
      this.#set({ lastCommand: { label, at: Date.now(), ok: true } });
    }

    listen() {
      this.#enqueue({
        label: "Listen for replies",
        quiet: true,
        work: async () => {
          const source = await this.#service.getCharacteristic(NOTIFY);
          source.addEventListener("characteristicvaluechanged", this.#onReply);
          await source.startNotifications();
          this.#log("ok", "Listening for replies on fff4");
          this.#set({ listening: true });
        },
      });
    }

    #onReply = (event) => {
      const { buffer, byteOffset, byteLength } = event.target.value;
      this.#log("in", P.toHex(new Uint8Array(buffer, byteOffset, byteLength)));
    };

    #enqueue(job) {
      const waiting = job.key ? this.#queue.findIndex((other) => other.key === job.key) : -1;
      if (waiting >= 0) this.#queue[waiting] = job;
      else this.#queue.push(job);
      this.#pump();
    }

    async #pump() {
      if (this.#pumping) return;
      this.#pumping = true;
      while (this.#queue.length) {
        const job = this.#queue.shift();
        const run = this.#run;
        let ok = true;
        if (!job.quiet) this.#log("info", job.label);
        try {
          // Background reads must never hold up the controls for long.
          await (job.quiet ? withTimeout(job.work(), WRITE_TIMEOUT, job.label) : job.work());
        } catch (error) {
          ok = false;
          this.#log(job.quiet ? "warn" : "error", `${job.label} failed: ${error.name}: ${error.message}`);
        }
        if (job.quiet || (run !== this.#run && ok)) continue;
        this.#set({
          sent: this.sent + (ok ? 1 : 0),
          failed: this.failed + (ok ? 0 : 1),
          lastCommand: { label: job.label, at: Date.now(), ok },
        });
      }
      this.#pumping = false;
    }

    async #write(packet, quiet) {
      const writer = this.#writer;
      if (!writer) throw new Error("Not connected");
      const data = Uint8Array.from(packet);
      if (!quiet) this.#log("out", P.toHex(data));
      const write = writer.properties.writeWithoutResponse
        ? writer.writeValueWithoutResponse(data)
        : writer.writeValueWithResponse(data);
      await withTimeout(write, WRITE_TIMEOUT, "Sending");
    }
  }

  root.Light = Light;
})(this);
