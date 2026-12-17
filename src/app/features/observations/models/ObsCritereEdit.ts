import { IObsCritereEdit } from "../interfaces/IObsCritereEdit";

export class ObsCritereEdit {
    observation_id: number =0;
    critere_id: number = 0;
    statut_id: number = 0;
    slug: string = "";

    copy(): ObsCritereEdit {
        const copy = new ObsCritereEdit();

        copy.observation_id = this.observation_id;
        copy.critere_id = this.critere_id;
        copy.statut_id = this.statut_id;
        copy.slug = this.slug;

        return copy;
    }

    static fromJson(data: IObsCritereEdit): ObsCritereEdit {
        const obsCritereEdit = new ObsCritereEdit();

        obsCritereEdit.observation_id = data.observation_id;
        obsCritereEdit.critere_id = data.critere_id;
        obsCritereEdit.statut_id = data.statut_id;
        obsCritereEdit.slug = data.slug;

        return obsCritereEdit;
    }

    toJson(): IObsCritereEdit {
        
        return {
            ...this,
        
        };
    }
}
