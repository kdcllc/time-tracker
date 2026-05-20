import { ISyncCoordinator } from "../core/ports/sync";

export class DataChangeNotifier {
  constructor(private readonly sync: ISyncCoordinator | undefined) {}

  notify(): void {
    this.sync?.schedulePush();
  }
}
