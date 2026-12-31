import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";

import {
  DEFAULTS,
  PrescriptionError,
  buildPlaintext,
  encodeToken,
  parseSerial,
  summarize,
  validatePrescription,
} from "../assets/psp-codec.js";

if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto });
}

function makeInput(overrides = {}) {
  return { ...DEFAULTS, ...overrides };
}

test("default inputs are all zero and produce the expected token", async () => {
  const prescription = validatePrescription(makeInput());
  assert.equal(prescription.leftSphQ, 0);
  assert.equal(prescription.rightSphQ, 0);
  assert.equal(summarize(prescription), "左 0.00D　右 0.00D");

  const { token, plaintext } = await encodeToken(prescription);
  assert.equal(plaintext, "1,0,0,0,0,0,0,AZC1LC000000");
  assert.equal(token, "VS7MGcT2MjiMiltEJR3QQuaHrhNK/lVFSi1xCsbJB3s=");
});

test("negative-cylinder and full-block PKCS#7 padding match known vectors", async () => {
  const prescription = validatePrescription(
    makeInput({
      leftSph: "-1.50",
      leftCyl: "-0.75",
      leftAxis: "180",
      rightSph: "-1.00",
    }),
  );

  const { bytes, padded, text } = buildPlaintext(prescription);
  assert.equal(text, "1,-6,-3,180,-4,0,0,AZC1LC000000");
  assert.equal(bytes.at(-1), 0);
  assert.equal(bytes.length, 32);
  assert.equal(padded.length, 48);
  assert.deepEqual([...padded.subarray(32)], Array(16).fill(16));

  const { token } = await encodeToken(prescription);
  assert.equal(
    token,
    "lHccduq/ty5gIgZf5mp+f3qS5ly1ZqKG7UYYgEMXSd3E7pENzfDASQBfp4N+m06J",
  );
});

test("positive sphere and a different valid serial encode independently", async () => {
  const prescription = validatePrescription(
    makeInput({
      leftSph: "1.00",
      leftCyl: "-0.75",
      leftAxis: "90",
      rightSph: "-1.00",
      serial: "AZC1LC123456",
    }),
  );
  const { token } = await encodeToken(prescription);
  assert.equal(
    token,
    "YF1fXVzQ3Api8a/GmnQwjgUJ2B7/BZeMIlPWCE78Ahw=",
  );
});

test("high-power prescriptions above 1000 degrees encode correctly", async () => {
  const prescription = validatePrescription(
    makeInput({
      leftSph: "-12.00",
      leftCyl: "-11.00",
      leftAxis: "180",
      rightSph: "-10.25",
      rightCyl: "-2.00",
      rightAxis: "90",
    }),
  );
  assert.equal(prescription.leftSphQ, -48);
  assert.equal(prescription.leftCylQ, -44);
  assert.equal(prescription.rightSphQ, -41);
  assert.equal(prescription.rightCylQ, -8);

  const { token, plaintext } = await encodeToken(prescription);
  assert.equal(plaintext, "1,-48,-44,180,-41,-8,90,AZC1LC000000");
  assert.equal(
    token,
    "tdLtIBiISYc54+Vqv44NBq0hbA3iRxB4krRajVXJz0i7J+LvcGMqI69qLWpAakpl",
  );
});

test("invalid inputs are rejected with readable messages", () => {
  assert.throws(
    () => validatePrescription(makeInput({ leftCyl: "0.50" })),
    (error) =>
      error instanceof PrescriptionError &&
      error.message.includes("负柱镜格式"),
  );
  assert.throws(
    () => validatePrescription(makeInput({ leftCyl: "-0.30" })),
    /0.25D/,
  );
  assert.throws(
    () =>
      validatePrescription(
        makeInput({ leftCyl: "-0.75", leftAxis: "181" }),
      ),
    /1–180/,
  );
  assert.throws(
    () => validatePrescription(makeInput({ leftCyl: "0", leftAxis: "90" })),
    /轴位应为 0/,
  );
  assert.throws(() => parseSerial("PSP000000000"), /AZC1LC/);
  assert.throws(() => parseSerial("AZC1LC12345"), /AZC1LC/);
  assert.throws(
    () => validatePrescription(makeInput({ leftSph: "-20.25" })),
    /-20\.00D 至 \+20\.00D/,
  );
  assert.throws(
    () =>
      validatePrescription(
        makeInput({ leftCyl: "-20.25", leftAxis: "180" }),
      ),
    /-20\.00D 至 0\.00D/,
  );
});

test("normalization accepts common full-width input", async () => {
  const prescription = validatePrescription(
    makeInput({
      leftSph: "−１．５０",
      leftCyl: "０．００",
      leftAxis: "０",
      rightSph: "−１．００",
    }),
  );
  const { token } = await encodeToken(prescription);
  assert.equal(token, "4MQQc86FEbKOSk6wqBga/xS0ohvczs8eZXcglHovGQY=");
});
