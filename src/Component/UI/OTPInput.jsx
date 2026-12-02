import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

const OTPInput = forwardRef(function OTPInput(
  { length = 6, onChange, disabled = false },
  ref,
) {
  const [digits, setDigits] = useState(() => Array(length).fill(""));
  const inputsRef = useRef([]);

  useImperativeHandle(ref, () => ({
    resetOtp: () => {
      setDigits(Array(length).fill(""));
      onChange?.("");
      inputsRef.current[0]?.focus();
    },
  }));

  useEffect(() => {
    onChange?.(digits.join(""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits]);

  const updateAt = (index, value) => {
    const next = [...digits];
    next[index] = value;
    setDigits(next);
  };

  const handleChange = (index, event) => {
    const raw = event.target.value.replace(/\D/g, "");
    if (!raw) {
      updateAt(index, "");
      return;
    }
    const char = raw.slice(-1);
    updateAt(index, char);
    if (index < length - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, length);
    if (!pasted) return;
    const next = Array(length)
      .fill("")
      .map((_, i) => pasted[i] || "");
    setDigits(next);
    const focusIndex = Math.min(pasted.length, length - 1);
    inputsRef.current[focusIndex]?.focus();
  };

  return (
    <div className="flex justify-center gap-2 sm:gap-2.5" onPaste={handlePaste}>
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={1}
          value={digit}
          disabled={disabled}
          onChange={(e) => handleChange(index, e)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          className="h-12 w-10 rounded-control border border-line bg-surface text-center text-lg font-semibold text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 sm:h-13 sm:w-11"
          aria-label={`Digit ${index + 1}`}
        />
      ))}
    </div>
  );
});

export default OTPInput;
