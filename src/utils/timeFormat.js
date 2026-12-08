const TimeFormat = {
  format(value) {
    if (!Number.isFinite(value)) return "00:00";
    const m = Math.floor(value / 60).toString().padStart(2, "0");
    const s = Math.floor(value % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }
};

export default TimeFormat