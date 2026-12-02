import '@testing-library/jest-dom'
import {fireEvent, render, screen, within} from '@testing-library/react'
import {ChakraProvider} from '@chakra-ui/react'
import PlayoffScenario from '../components/groups/PlayoffScenario'
import {OddsTeam} from '../utility/playoffOdds'
import theme from '../theme'

const teams: OddsTeam[] = [
	{id: 1, wins: 7, losses: 4, ties: 0, pf: 1200, mean: 100, stdDev: 10, divisionId: 1},
	{id: 2, wins: 7, losses: 4, ties: 0, pf: 1100, mean: 100, stdDev: 10, divisionId: 1},
	{id: 3, wins: 6, losses: 5, ties: 0, pf: 1000, mean: 100, stdDev: 10, divisionId: 2},
	{id: 4, wins: 6, losses: 5, ties: 0, pf: 900, mean: 100, stdDev: 10, divisionId: 2},
]
const names = new Map([[1, 'Atlas'], [2, 'Foxes'], [3, 'Comets'], [4, 'Bears']])
const games = [
	{week: 12, a: 1, b: 3}, {week: 12, a: 2, b: 4},
	{week: 13, a: 1, b: 2}, {week: 13, a: 3, b: 4},
]
const props = {
	teams, teamNames: names, teamAvatars: new Map([[1, 'https://example.test/atlas.png']]),
	divisionCount: 2, divisionNames: {'1': 'North', '2': 'South'},
	divisionAvatars: {'1': 'https://example.test/north.png'}, games, incompleteSchedule: false, hasRemaining: true,
	playoffTeams: 2, divisionSpots: 0, divisionWinnersFirst: false,
}

const renderScenario = (overrides: Partial<typeof props> = {}) =>
	render(<ChakraProvider theme={theme}><PlayoffScenario {...props} {...overrides} /></ChakraProvider>)

const pick = (week: number, winner: string, loser: string) =>
	fireEvent.click(screen.getByRole('button', {name: new RegExp(`^Week ${week}: pick ${winner} over ${loser}`)}))

const standing = (name: string) => {
	const heading = screen.getByRole('heading', {name: /scenario (final )?standings/i})
	return within(heading.parentElement!).getByText(name).parentElement!
}

describe('PlayoffScenario', () => {
	it('groups matchup picks under their respective week headings', () => {
		renderScenario()
		const week12 = screen.getByRole('region', {name: 'Week 12'})
		const week13 = screen.getByRole('region', {name: 'Week 13'})
		expect(within(week12).getByRole('button', {name: /pick Atlas over Comets/})).toBeInTheDocument()
		expect(within(week13).getByRole('button', {name: /pick Atlas over Foxes/})).toBeInTheDocument()
		expect(within(week12).queryByRole('button', {name: /pick Atlas over Foxes/})).not.toBeInTheDocument()
	})

	it('updates both records and playoff positions, supports changing and clearing picks, and resets', () => {
		renderScenario()
		expect(screen.getByText('0 of 4 available games picked')).toBeInTheDocument()
		expect(standing('Atlas')).toHaveTextContent('7-4')
		pick(12, 'Comets', 'Atlas')
		expect(standing('Atlas')).toHaveTextContent('7-5')
		expect(standing('Comets')).toHaveTextContent('7-5')
		expect(standing('Comets')).toHaveTextContent('OUT')
		pick(13, 'Comets', 'Bears')
		expect(standing('Comets')).toHaveTextContent('IN')
		pick(13, 'Comets', 'Bears')
		pick(12, 'Atlas', 'Comets')
		expect(standing('Atlas')).toHaveTextContent('8-4')
		expect(standing('Comets')).toHaveTextContent('6-6')
		pick(12, 'Atlas', 'Comets')
		expect(standing('Atlas')).toHaveTextContent('7-4')
		pick(12, 'Atlas', 'Comets')
		pick(12, 'Foxes', 'Bears')
		pick(13, 'Atlas', 'Foxes')
		pick(13, 'Comets', 'Bears')
		expect(screen.getByRole('heading', {name: 'Scenario final standings'})).toBeInTheDocument()
		expect(standing('Atlas')).toHaveTextContent('9-4')
		expect(standing('Foxes')).toHaveTextContent('8-5')
		expect(standing('Comets')).toHaveTextContent('7-6')
		expect(standing('Bears')).toHaveTextContent('6-7')
		fireEvent.click(screen.getByRole('button', {name: 'Reset to predictions'}))
		expect(screen.getByText('0 of 4 available games picked')).toBeInTheDocument()
		expect(standing('Atlas')).toHaveTextContent('7-4')
		expect(screen.getByRole('button', {name: /Week 12: pick Atlas/})).toHaveAttribute('aria-pressed', 'false')
	})

	it('honors division qualification and current points for tied records', () => {
		renderScenario({divisionSpots: 1})
		expect(standing('Atlas')).toHaveTextContent('IN')
		expect(standing('Foxes')).toHaveTextContent('OUT')
		expect(standing('Comets')).toHaveTextContent('IN')
		pick(12, 'Bears', 'Foxes')
		expect(standing('Bears')).toHaveTextContent('7-5')
		expect(standing('Bears')).toHaveTextContent('IN')
		expect(standing('Comets')).toHaveTextContent('OUT')
	})

	it('does not present an incomplete schedule as final', () => {
		renderScenario({games: [games[0]], incompleteSchedule: true})
		pick(12, 'Atlas', 'Comets')
		expect(screen.getByText(/some remaining matchups are unavailable or unpaired/i)).toBeInTheDocument()
		expect(screen.getByText(/standings are not final/i)).toBeInTheDocument()
		expect(screen.queryByRole('heading', {name: 'Scenario final standings'})).not.toBeInTheDocument()
	})

	it('explains when there are no remaining games', () => {
		renderScenario({games: [], hasRemaining: false})
		expect(screen.getByText('Regular season complete. No games left to pick.')).toBeInTheDocument()
		expect(screen.getByRole('heading', {name: 'Current standings'})).toBeInTheDocument()
	})

	it('groups by division and toggles display without changing seeds, qualification, or picks', () => {
		renderScenario({divisionSpots: 1})
		expect(screen.getByLabelText('Show divisions')).toBeChecked()
		expect(screen.getByRole('group', {name: 'North'})).toContainElement(standing('Foxes'))
		expect(screen.getByRole('group', {name: 'South'})).toContainElement(standing('Comets'))
		expect(standing('Foxes')).toHaveTextContent('OUT')
		expect(standing('Comets')).toHaveTextContent('IN')
		pick(12, 'Bears', 'Foxes')
		const bearsBefore = standing('Bears').textContent
		fireEvent.click(screen.getByLabelText('Show divisions'))
		expect(screen.queryByText('North')).not.toBeInTheDocument()
		expect(screen.queryByText('South')).not.toBeInTheDocument()
		expect(standing('Bears')).toHaveTextContent(bearsBefore!)
		expect(standing('Foxes')).toHaveTextContent('OUT')
		expect(screen.getByRole('button', {name: /Week 12: pick Bears over Foxes/})).toHaveAttribute('aria-pressed', 'true')
		fireEvent.click(screen.getByLabelText('Show divisions'))
		expect(screen.getByRole('group', {name: 'South'})).toContainElement(standing('Bears'))
	})

	it('keeps teams without a valid division visible and omits the switch for leagues without divisions', () => {
		const unassigned = teams.map((team) => team.id === 4 ? {...team, divisionId: undefined} : team)
		const {rerender} = renderScenario({teams: unassigned})
		expect(screen.getByRole('group', {name: 'Unassigned division'})).toContainElement(standing('Bears'))
		rerender(<ChakraProvider theme={theme}><PlayoffScenario {...props} teams={unassigned} divisionCount={0} /></ChakraProvider>)
		expect(screen.queryByLabelText('Show divisions')).not.toBeInTheDocument()
		expect(screen.queryByText('Unassigned division')).not.toBeInTheDocument()
		expect(standing('Bears')).toBeInTheDocument()
	})

	it('shows each team’s current record in matchups, including ties, regardless of scenario picks', () => {
		const tiedTeams = teams.map((team) => team.id === 1 ? {...team, ties: 1} : team)
		renderScenario({teams: tiedTeams})
		const atlas = screen.getByRole('button', {name: /Week 12: pick Atlas over Comets, current record 7-4-1/})
		expect(atlas).toHaveTextContent('7-4-1')
		expect(screen.getByRole('button', {name: /Week 12: pick Comets over Atlas/})).toHaveTextContent('6-5')
		pick(12, 'Atlas', 'Comets')
		expect(atlas).toHaveTextContent('7-4-1')
		expect(standing('Atlas')).toHaveTextContent('8-4-1')
		expect(screen.getByText('Records shown are current, before scenario picks.')).toBeInTheDocument()
	})

	it('shows team pictures and division images, with a fallback for divisions without images', () => {
		const preloads: HTMLImageElement[] = []
		const image = jest.spyOn(window, 'Image').mockImplementation(() => {
			const element = document.createElement('img')
			preloads.push(element)
			return element
		})
		try {
			renderScenario()
			preloads.filter((element) => ['https://example.test/atlas.png', 'https://example.test/north.png'].includes(element.src))
				.forEach((element) => fireEvent.load(element))
			const atlas = screen.getByRole('button', {name: /Week 12: pick Atlas over Comets/})
			expect(within(atlas).getByRole('img')).toHaveAttribute('src', 'https://example.test/atlas.png')
			const northHeader = screen.getByText('North').parentElement!
			const southHeader = screen.getByText('South').parentElement!
			expect(northHeader.querySelector('img')).toHaveAttribute('src', 'https://example.test/north.png')
			expect(southHeader.querySelector('img')).not.toBeInTheDocument()
			expect(southHeader.querySelector('[aria-hidden="true"]')).toBeInTheDocument()
			fireEvent.click(screen.getByLabelText('Show divisions'))
			expect(screen.queryByRole('group', {name: 'North'})).not.toBeInTheDocument()
		} finally {
			image.mockRestore()
		}
	})

	it('defaults to the matchup predictor, allows overrides and clears, and resets to predictions', () => {
		const strongerTeams = teams.map((team) => ({
			...team, mean: team.id === 1 ? 130 : team.id === 2 ? 110 : 90,
		}))
		renderScenario({teams: strongerTeams})
		const atlas = screen.getByRole('button', {name: /Week 12: pick Atlas over Comets/})
		const foxes = screen.getByRole('button', {name: /Week 12: pick Foxes over Bears/})
		const comets = screen.getByRole('button', {name: /Week 12: pick Comets over Atlas/})
		const reset = screen.getByRole('button', {name: 'Reset to predictions'})
		expect(atlas).toHaveAttribute('aria-pressed', 'true')
		expect(foxes).toHaveAttribute('aria-pressed', 'true')
		expect(screen.getByRole('button', {name: /Week 13: pick Atlas over Foxes/})).toHaveAttribute('aria-pressed', 'true')
		expect(screen.getByRole('button', {name: /Week 13: pick Comets over Bears/})).toHaveAttribute('aria-pressed', 'false')
		expect(screen.getByText('3 of 4 available games picked')).toBeInTheDocument()
		expect(standing('Atlas')).toHaveTextContent('9-4')
		expect(reset).toBeDisabled()

		fireEvent.click(comets)
		expect(atlas).toHaveAttribute('aria-pressed', 'false')
		expect(comets).toHaveAttribute('aria-pressed', 'true')
		expect(standing('Atlas')).toHaveTextContent('8-5')
		expect(screen.getByText('Your pick')).toBeInTheDocument()
		fireEvent.click(atlas)
		expect(reset).toBeDisabled()
		fireEvent.click(atlas)
		expect(atlas).toHaveAttribute('aria-pressed', 'false')
		expect(screen.getByText('2 of 4 available games picked')).toBeInTheDocument()
		pick(13, 'Comets', 'Bears')
		expect(screen.getByText('3 of 4 available games picked')).toBeInTheDocument()
		fireEvent.click(reset)
		expect(atlas).toHaveAttribute('aria-pressed', 'true')
		expect(screen.getByRole('button', {name: /Week 13: pick Comets over Bears/})).toHaveAttribute('aria-pressed', 'false')
		expect(standing('Atlas')).toHaveTextContent('9-4')
		expect(screen.getByText('3 of 4 available games picked')).toBeInTheDocument()
	})

	it('updates untouched predictions when team strength changes without overwriting manual picks', () => {
		const strongerTeams = teams.map((team) => ({
			...team, mean: team.id === 1 ? 130 : team.id === 2 ? 110 : 90,
		}))
		const {rerender} = renderScenario({teams: strongerTeams})
		pick(12, 'Comets', 'Atlas')
		const updated = strongerTeams.map((team) => team.id === 4 ? {...team, mean: 140} : team)
		rerender(<ChakraProvider theme={theme}><PlayoffScenario {...props} teams={updated} /></ChakraProvider>)
		expect(screen.getByRole('button', {name: /Week 12: pick Comets over Atlas/})).toHaveAttribute('aria-pressed', 'true')
		expect(screen.getByRole('button', {name: /Week 12: pick Bears over Foxes/})).toHaveAttribute('aria-pressed', 'true')
	})

	it('shows final scenario records when every matchup has a predicted favorite', () => {
		const rankedTeams = teams.map((team) => ({...team, mean: 140 - team.id * 10}))
		renderScenario({teams: rankedTeams})
		expect(screen.getByText('4 of 4 available games picked')).toBeInTheDocument()
		expect(screen.getByRole('heading', {name: 'Scenario final standings'})).toBeInTheDocument()
		expect(standing('Atlas')).toHaveTextContent('9-4')
		expect(standing('Foxes')).toHaveTextContent('8-5')
		expect(standing('Comets')).toHaveTextContent('7-6')
		expect(standing('Bears')).toHaveTextContent('6-7')
	})
})
