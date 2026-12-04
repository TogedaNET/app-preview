import { describe, expect, it } from "vitest";
import { badgeLabel, isActive, isTabBarHidden, navLabel, scrollsToTopOnReselect, SIDE_NAV, TAB_BAR } from "./nav";

describe("the destination lists", () => {
  it("keeps iOS's tab order: Home, Map, Create, Chats, Profile", () => {
    expect(TAB_BAR).toEqual(["home", "map", "create", "chats", "profile"]);
  });

  it("adds Search and Notifications in the side nav", () => {
    expect(SIDE_NAV).toEqual(["home", "search", "map", "chats", "notifications", "create", "profile"]);
  });
});

describe("isActive", () => {
  it("marks Home only on /", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/map", "/")).toBe(false);
    expect(isActive("/event", "/")).toBe(false);
  });

  it("marks a destination on its path and below", () => {
    expect(isActive("/messages", "/messages")).toBe(true);
    expect(isActive("/messages/abc", "/messages")).toBe(true);
    expect(isActive("/settings/wallet", "/settings")).toBe(true);
  });

  it("doesn't match a longer name that starts the same", () => {
    expect(isActive("/mapping", "/map")).toBe(false);
    expect(isActive("/profiles", "/profile")).toBe(false);
  });
});

describe("isTabBarHidden", () => {
  it("hides the tab bar in a chat room", () => {
    expect(isTabBarHidden("/messages/0b6f7c1e")).toBe(true);
    expect(isTabBarHidden("/messages/0b6f7c1e/")).toBe(true);
  });

  it("keeps it on the chat lists", () => {
    expect(isTabBarHidden("/messages")).toBe(false);
    expect(isTabBarHidden("/messages/archived")).toBe(false);
    expect(isTabBarHidden("/messages/new")).toBe(false);
    expect(isTabBarHidden("/messages/new-group")).toBe(false);
  });

  it("keeps it on a room's own pages and everywhere else", () => {
    expect(isTabBarHidden("/messages/0b6f7c1e/info")).toBe(false);
    expect(isTabBarHidden("/")).toBe(false);
    expect(isTabBarHidden("/event/abc")).toBe(false);
  });
});

describe("scrollsToTopOnReselect (NavigationManager.swift:149-161)", () => {
  it("scrolls on Home and Chats only", () => {
    expect(scrollsToTopOnReselect("home")).toBe(true);
    expect(scrollsToTopOnReselect("chats")).toBe(true);
    expect(scrollsToTopOnReselect("map")).toBe(false);
    expect(scrollsToTopOnReselect("profile")).toBe(false);
    expect(scrollsToTopOnReselect("settings")).toBe(false);
  });
});

describe("badgeLabel", () => {
  it("shows nothing at 0 or below", () => {
    expect(badgeLabel(0)).toBeNull();
    expect(badgeLabel(-3, 99)).toBeNull();
    expect(badgeLabel(Number.NaN)).toBeNull();
  });

  it("caps the bell at +99 (CustomNavBar.swift:70-101)", () => {
    expect(badgeLabel(1, 99)).toBe("1");
    expect(badgeLabel(9, 99)).toBe("9");
    expect(badgeLabel(10, 99)).toBe("10");
    expect(badgeLabel(99, 99)).toBe("99");
    expect(badgeLabel(100, 99)).toBe("+99");
    expect(badgeLabel(4321, 99)).toBe("+99");
  });

  it("shows the Chats count as it is (.badge, MainTabView.swift:51)", () => {
    expect(badgeLabel(3)).toBe("3");
    expect(badgeLabel(150)).toBe("150");
  });
});

describe("navLabel", () => {
  it("adds the unread count to the name", () => {
    expect(navLabel("Chats", 0)).toBe("Chats");
    expect(navLabel("Chats", 3)).toBe("Chats, 3 unread");
  });
});
