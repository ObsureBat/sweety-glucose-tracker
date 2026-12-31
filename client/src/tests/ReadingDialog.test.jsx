import React from "react";
import { test, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import ReadingDialog from "../components/ReadingDialog";
import { api } from "../services/api";

vi.mock("../services/api", () => ({ api: vi.fn() }));

// jsdom does not implement the browser's native dialog methods.
HTMLDialogElement.prototype.showModal = function () { this.open = true; };
HTMLDialogElement.prototype.close = function () { this.open = false; };

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

const entry = { date: "2024-03-15", timeSlot: "After lunch" };
function setup(action = "add", rows = []) {
    const reading = action === "add" ? entry : { ...entry, id: 5, value: 125 };
    const callbacks = { close: vi.fn(), saved: vi.fn(), onLogout: vi.fn() };
    render(<ReadingDialog action={action} rows={rows} reading={reading} {...callbacks} />);
    return { ...callbacks, user: userEvent.setup() };
}
const glucose = () => screen.getByLabelText(/Blood glucose/);
const button = name => screen.getByRole("button", { name });

test("opens the selected slot and disables occupied slots", () => {
    setup("add", [{ id: 8, timeSlot: "After dinner" }]);
    expect(screen.getByLabelText("Time slot")).toHaveValue(entry.timeSlot);
    expect(screen.getByRole("option", {name:"After dinner"})).toBeDisabled();
});

test.each(["", "39", "601", "125.5"])("rejects glucose '%s'", async value => {
    const { user } = setup();
    if (value) await user.type(glucose(), value);
    await user.click(button("Save reading"));
    expect(screen.getByRole("alert")).toHaveTextContent(value ? /whole number/ : /enter a glucose value/);
    expect(api).not.toHaveBeenCalled();
});

test("rejects a future date", async () => {
    const { user } = setup();
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2999-01-01" } });
    await user.click(button("Save reading"));
    expect(screen.getByRole("alert")).toHaveTextContent(/future/);
    expect(api).not.toHaveBeenCalled();
});

test.each([40, 125, 600])("submits %i as a number", async value => {
    const { user, saved } = setup();
    await user.type(glucose(), String(value));
    await user.click(button("Save reading"));
    expect(api).toHaveBeenCalledWith("/readings", { ...entry, value });
    expect(saved).toHaveBeenCalledWith(entry.date, "Reading saved");
});

test("edits a prefilled value", async () => {
    const { user } = setup("edit");
    expect(glucose()).toHaveValue("125");
    await user.clear(glucose());
    await user.type(glucose(), "130");
    await user.click(button("Update reading"));
    expect(api).toHaveBeenCalledWith("/readings/5", { ...entry, value: 130 }, "PUT");
});

test.each(["add", "delete"])("cancel %s makes no request", async action => {
    const { user, close } = setup(action);
    await user.click(button("Cancel"));
    expect(close).toHaveBeenCalledOnce();
    expect(api).not.toHaveBeenCalled();
});

test("deletes only after confirmation", async () => {
    const { user } = setup("delete");
    expect(screen.getByRole("dialog")).toHaveTextContent("125 mg/dL");
    expect(api).not.toHaveBeenCalled();
    await user.click(button("Delete"));
    expect(api).toHaveBeenCalledWith("/readings/5", undefined, "DELETE");
});

test("keeps the form open on a server error", async () => {
    const { user, saved } = setup("edit");
    api.mockRejectedValueOnce(new Error("Slot taken"));
    await user.click(button("Update reading"));
    expect(screen.getByRole("alert")).toHaveTextContent("Slot taken");
    expect(saved).not.toHaveBeenCalled();
});

test("returns to login on session expiry", async () => {
    const { user, onLogout } = setup("edit");
    api.mockRejectedValueOnce({ status: 401 });
    await user.click(button("Update reading"));
    expect(onLogout).toHaveBeenCalledOnce();
});
