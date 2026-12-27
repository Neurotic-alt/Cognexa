import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { settingsStore } from "@/lib/data/stores";
import { PreparationGate } from "@/components/app/Preparation";

const sync = vi.hoisted(()=>({state:"saved"}));
vi.mock("@/lib/data/cloud-sync",()=>({useSyncStatus:()=>sync,accountLoadBlocked:()=>false}));
afterEach(()=>{cleanup();settingsStore.reset();sync.state="saved";});

it("asks a signed-in learner once and preserves the existing profile",()=>{
  settingsStore.set(s=>({...s,name:"Learner",yearGroup:"Class 9",curriculum:"CBSE"}));
  const gate = <PreparationGate><p>Dashboard ready</p></PreparationGate>;
  const first = render(gate);
  expect(screen.queryByText("NEET")).toBeNull();
  fireEvent.change(screen.getByLabelText("Class"),{target:{value:"Class 11"}});
  fireEvent.click(screen.getByText("NEET"));
  fireEvent.click(screen.getByText("Save my plan"));
  expect(settingsStore.get()).toMatchObject({name:"Learner",yearGroup:"Class 11",preparation:{goal:"neet"}});
  expect(screen.getByText("Dashboard ready")).toBeTruthy();
  first.unmount();
  render(gate);
  expect(screen.queryByText("Save my plan")).toBeNull();
});
it("does not interrupt guests or require a goal",()=>{
  sync.state="guest";
  const gate = <PreparationGate><p>Dashboard ready</p></PreparationGate>;
  render(gate);
  expect(screen.getByText("Dashboard ready")).toBeTruthy();
  cleanup();
  sync.state="saved";
  render(gate);
  fireEvent.click(screen.getByText("Decide later"));
  expect(settingsStore.get().preparation).toBeUndefined();
  expect(screen.getByText("Dashboard ready")).toBeTruthy();
});
