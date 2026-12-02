import '@testing-library/jest-dom'
import {fireEvent, render, screen, within} from '@testing-library/react'
import {ChakraProvider} from '@chakra-ui/react'
import League, {SeasonPortion} from '../classes/custom/League'
import PlayoffOdds from '../components/groups/PlayoffOdds'
import theme from '../theme'

const mockUseSWR = jest.fn((_key: string | null) => ({
	data: [[{matchup_id: 1, roster_id: 1}, {matchup_id: 1, roster_id: 2}]],
	error: undefined,
}))
jest.mock('swr', () => ({
	__esModule: true,
	default: (key: string | null) => mockUseSWR(key),
}))

const makeLeague = (portion: SeasonPortion): League => {
	const home = {roster_id: 1, pf: 120}
	const away = {roster_id: 2, pf: 80}
	return Object.assign(Object.create(League.prototype), {
		settings: {league_id: 'test-league', settings: {playoff_week_start: 3, playoff_teams: 1, divisions: 0, last_scored_leg: 1}},
		seasonPortion: portion,
		members: new Map([
			[1, {roster: {roster_id: 1}, name: 'Alpha', getTeamAvatar: () => ''}],
			[2, {roster: {roster_id: 2}, name: 'Beta', getTeamAvatar: () => ''}],
		]),
		weeks: new Map([[1, {
			matchups: new Map([[1, {homeTeam: home, awayTeam: away, winnerRosterId: 1}]]),
			getAllTeams: () => [home, away],
		}]]),
	})
}

describe('PlayoffOdds scenario integration', () => {
	beforeEach(() => mockUseSWR.mockClear())

	it('uses played results and the remaining schedule for scenario records', () => {
		render(<ChakraProvider theme={theme}><PlayoffOdds league={makeLeague(SeasonPortion.ALL)} /></ChakraProvider>)
		expect(mockUseSWR).toHaveBeenCalledWith('schedule-test-league-2-2')
		const heading = screen.getByRole('heading', {name: 'Scenario final standings'})
		const standings = within(heading.parentElement!)
		const alphaRow = () => standings.getByText('Alpha').parentElement!
		expect(alphaRow()).toHaveTextContent('2-0')
		fireEvent.click(screen.getByRole('button', {name: /Week 2: pick Beta over Alpha/}))
		expect(alphaRow()).toHaveTextContent('1-1')
		expect(standings.getByText('Beta').parentElement!).toHaveTextContent('1-1')
	})

	it('does not simulate or fetch a schedule when the postseason filter excludes regular-season results', () => {
		render(<ChakraProvider theme={theme}><PlayoffOdds league={makeLeague(SeasonPortion.POST)} /></ChakraProvider>)
		expect(mockUseSWR).toHaveBeenCalledWith(null)
		expect(screen.getByText(/Select Regular or All in the season filter/)).toBeInTheDocument()
		expect(screen.queryByRole('heading', {name: 'Playoff Scenario'})).not.toBeInTheDocument()
	})
})
