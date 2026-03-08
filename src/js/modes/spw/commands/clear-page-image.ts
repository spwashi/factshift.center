import {initPageImage} from "../../../ui/page-image";
import {setSpwashiItem} from "../../../spwashi/storage";

export function runClearPageImageCommand() {
  {
    setSpwashiItem('parameters.page-image', '');
    initPageImage();
    return;
  }
}
