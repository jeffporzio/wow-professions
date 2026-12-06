import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { StepInput, type StepKind } from './StepInput';

function Harness({ kind, step, bigStep, min }: { kind: StepKind; step: number; bigStep: number; min?: number }) {
  const [v, setV] = useState('');
  return <StepInput label="Thing" kind={kind} step={step} bigStep={bigStep} min={min} value={v} onChange={setV} />;
}
const box = () => screen.getByLabelText('Thing') as HTMLInputElement;

test('money: up arrow adds 10s from blank, twice makes 20s', async () => {
  render(<Harness kind="money" step={1000} bigStep={10000} />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase Thing' }));
  expect(box().value).toBe('10s');
  await userEvent.click(screen.getByRole('button', { name: 'Increase Thing' }));
  expect(box().value).toBe('20s');
});

test('shift-click takes the big step', async () => {
  render(<Harness kind="money" step={1000} bigStep={10000} />);
  const user = userEvent.setup();
  await user.keyboard('{Shift>}');
  await user.click(screen.getByRole('button', { name: 'Increase Thing' }));
  await user.keyboard('{/Shift}');
  expect(box().value).toBe('1g');
});

test('money can go negative when no min is set', async () => {
  render(<Harness kind="money" step={1000} bigStep={10000} />);
  await userEvent.click(screen.getByRole('button', { name: 'Decrease Thing' }));
  expect(box().value).toBe('-10s');
});

test('number with min 0 stops at 0', async () => {
  render(<Harness kind="number" step={1} bigStep={10} min={0} />);
  await userEvent.click(screen.getByRole('button', { name: 'Decrease Thing' }));
  expect(box().value).toBe('0');
});

test('arrow keys step inside the box', async () => {
  render(<Harness kind="number" step={1} bigStep={10} min={0} />);
  fireEvent.keyDown(box(), { key: 'ArrowUp' });
  fireEvent.keyDown(box(), { key: 'ArrowUp' });
  expect(box().value).toBe('2');
  fireEvent.keyDown(box(), { key: 'ArrowUp', shiftKey: true });
  expect(box().value).toBe('12');
  fireEvent.keyDown(box(), { key: 'ArrowDown' });
  expect(box().value).toBe('11');
});

test('steps from a typed value, keeping its units', async () => {
  render(<Harness kind="money" step={1000} bigStep={10000} />);
  await userEvent.type(box(), '1g 5s');
  await userEvent.click(screen.getByRole('button', { name: 'Increase Thing' }));
  expect(box().value).toBe('1g 15s');
});

test('invalid text is left alone by the arrows', async () => {
  render(<Harness kind="number" step={1} bigStep={10} />);
  await userEvent.type(box(), 'abc');
  await userEvent.click(screen.getByRole('button', { name: 'Increase Thing' }));
  expect(box().value).toBe('abc');
});
