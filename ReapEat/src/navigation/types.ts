export type RootTabParamList = {
  Fridge: undefined;
  /** cookWithLotId: set by "Cook with this" on a Fridge card; Cook selects that lot. */
  Cook: { cookWithLotId?: string } | undefined;
  Saved: undefined;
};
