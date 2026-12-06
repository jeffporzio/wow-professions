import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { StepInput, type StepKind } from './StepInput';

function Harness({ kind, step, bigStep, min }: { kind: StepKind; step: number; bigStep: number; min?: number }) {
  const [v, setV] = useState('');
  return <StepInput label="Thing" kind={kind} step={step} bigStep={bigStep} min={min} value={v} onChange={setV} />;
}
const box = () => screen.getByLabelText('Thing') as HTMLInputElement;

test('money: up arrow adds 10s from blank, then steps by 1s', async () => {
  render(<Harness kind="money" step={1000} bigStep={10000} />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase Thing' }));
  expect(box().value).toBe('10s');
  await userEvent.click(screen.getByRole('button', { name: 'Increase Thing' }));
  expect(box().value).toBe('11s');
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

test('money steps by its largest coin: 9s 22c → 10s 22c / 8s 22c', async () => {
  render(<Harness kind="money" step={1000} bigStep={10000} />);
  await userEvent.type(box(), '9s 22c');
  fireEvent.keyDown(box(), { key: 'ArrowUp' });
  expect(box().value).toBe('10s 22c');
  fireEvent.keyDown(box(), { key: 'ArrowDown' });
  fireEvent.keyDown(box(), { key: 'ArrowDown' });
  expect(box().value).toBe('8s 22c');
});

test('money: gold steps by 1g, Shift by 10g; copper by 1c', async () => {
  render(<Harness kind="money" step={1000} bigStep={10000} />);
  await userEvent.type(box(), '1g 5s');
  fireEvent.keyDown(box(), { key: 'ArrowUp' });
  expect(box().value).toBe('2g 5s');
  fireEvent.keyDown(box(), { key: 'ArrowUp', shiftKey: true });
  expect(box().value).toBe('12g 5s');
  await userEvent.clear(box());
  await userEvent.type(box(), '37c');
  fireEvent.keyDown(box(), { key: 'ArrowUp' });
  expect(box().value).toBe('38c');
});

test('money: stepping down from a round coin drops to the next coin, not to 0', async () => {
  render(<Harness kind="money" step={1000} bigStep={10000} />);
  await userEvent.type(box(), '1g');
  fireEvent.keyDown(box(), { key: 'ArrowDown' });
  expect(box().value).toBe('99s');
});

test('invalid text is left alone by the arrows', async () => {
  render(<Harness kind="number" step={1} bigStep={10} />);
  await userEvent.type(box(), 'abc');
  await userEvent.click(screen.getByRole('button', { name: 'Increase Thing' }));
  expect(box().value).toBe('abc');
});
