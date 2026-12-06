const CKAN_BASE_URL = 'https://ckan.multimediagdansk.pl';

const TRISTAR_RESOURCE_ID =
  'e8506a0a-9887-4468-9eba-d11e483cea63';

export class CkanApi {
  async getTristarMetadata() {
    const url =
      `${CKAN_BASE_URL}/api/3/action/resource_show?id=${TRISTAR_RESOURCE_ID}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error('Nie udało się pobrać danych CKAN.');
    }

    return response.json();
  }
}