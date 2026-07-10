*** Settings ***
    Documentation        验证 gateway.dbc 中 ParkingMsg.ParkMode（泊车模式）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ParkingMsg.ParkMode 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ParkingMsg.ParkMode（泊车模式）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_092] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ParkingMsg (0x115)
    [Teardown]    Log    [TC_CAN_092] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ParkingMsg.ParkMode
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ParkingMsg}    ${CAN.Gateway.ParkingMsg.ParkMode}    >= 0
    Log    CAN.Gateway.ParkingMsg.ParkMode 断言通过: >= 0

*** Keywords ***
