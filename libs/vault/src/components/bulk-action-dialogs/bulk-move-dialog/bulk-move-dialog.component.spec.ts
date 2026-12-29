import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { ReactiveFormsModule } from "@angular/forms";
import { mock } from "jest-mock-extended";
import { BehaviorSubject, of } from "rxjs";

import { AccountService } from "@bitwarden/common/auth/abstractions/account.service";
import { UserId } from "@bitwarden/common/types/guid";
import { FolderService } from "@bitwarden/common/vault/abstractions/folder/folder.service.abstraction";
import { FolderView } from "@bitwarden/common/vault/models/view/folder.view";
import { DialogRef, DIALOG_DATA } from "@bitwarden/components";

import { VaultFolderMoveService } from "../../../services/vault-folder-move.service";
import { Vfo1TerminologyService } from "../../../services/vfo1-terminology.service";

import {
  BulkMoveDialogCipher,
  BulkMoveDialogComponent,
  BulkMoveDialogResult,
} from "./bulk-move-dialog.component";

const userId = "user-1" as UserId;

describe("BulkMoveDialogComponent", () => {
  const folderMoveService = mock<VaultFolderMoveService>();
  const dialogRef = mock<DialogRef>();

  function create(ciphers: BulkMoveDialogCipher[]): BulkMoveDialogComponent {
    const folderService = mock<FolderService>();
    folderService.folderViews$.mockReturnValue(
      of([
        { id: "work", name: "Work" } as FolderView,
        { id: "family", name: "Family" } as FolderView,
        { id: "", name: "No folder" } as FolderView,
      ]),
    );

    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      declarations: [BulkMoveDialogComponent],
      providers: [
        { provide: DIALOG_DATA, useValue: { ciphers } },
        { provide: DialogRef, useValue: dialogRef },
        { provide: VaultFolderMoveService, useValue: folderMoveService },
        { provide: FolderService, useValue: folderService },
        {
          provide: AccountService,
          useValue: { activeAccount$: new BehaviorSubject({ id: userId }) },
        },
        { provide: Vfo1TerminologyService, useValue: { enabled: signal(true) } },
      ],
    }).overrideTemplate(BulkMoveDialogComponent, "");

    return TestBed.createComponent(BulkMoveDialogComponent).componentInstance;
  }

  // The specs read the template-facing members directly.
  const view = (component: BulkMoveDialogComponent) => component as any;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("preselects the folder when every item is already in it, with Save disabled", () => {
    const component = view(
      create([
        { id: "a", folderId: "work" },
        { id: "b", folderId: "work" },
      ]),
    );

    expect(component.sharedFolderId).toBe("work");
    expect(component.formGroup.value.folderId).toBe("work");
    expect(component.saveDisabled()).toBe(true);
  });

  it("treats items with no folder as sharing the No folder option", () => {
    const component = view(create([{ id: "a" }, { id: "b", folderId: null }]));

    expect(component.sharedFolderId).toBe("");
    expect(component.saveDisabled()).toBe(true);
  });

  it("preselects nothing when the items are in different folders", () => {
    const component = view(create([{ id: "a", folderId: "work" }, { id: "b" }]));

    expect(component.sharedFolderId).toBeUndefined();
    expect(component.formGroup.value.folderId).toBeNull();
    expect(component.saveDisabled()).toBe(true);
  });

  it("moves only the items not already in the chosen folder", async () => {
    const component = view(
      create([{ id: "a", folderId: "work" }, { id: "b", folderId: "family" }, { id: "c" }]),
    );
    component.formGroup.controls.folderId.setValue("family");

    await component.submit();

    expect(folderMoveService.move).toHaveBeenCalledWith(
      [{ id: "a", folderId: "work" }, { id: "c" }],
      {
        id: "family",
        name: "Family",
      },
    );
    expect(dialogRef.close).toHaveBeenCalledWith(BulkMoveDialogResult.Moved);
  });

  it("takes an item out of its folder", async () => {
    const component = view(create([{ id: "a", folderId: "work" }, { id: "b" }]));
    component.formGroup.controls.folderId.setValue("");

    await component.submit();

    expect(folderMoveService.move).toHaveBeenCalledWith([{ id: "a", folderId: "work" }], {
      id: undefined,
      name: "No folder",
    });
  });

  it("does nothing when no item would change", async () => {
    const component = view(create([{ id: "a", folderId: "work" }]));

    await component.submit();

    expect(folderMoveService.move).not.toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });
});
